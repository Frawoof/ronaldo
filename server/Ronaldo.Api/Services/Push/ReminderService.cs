using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Chạy ngầm mỗi phút:
/// 1. Gửi lời nhắc theo các mốc của từng deadline (trước 1 ngày, trước 1 giờ...).
/// 2. Gửi lại các deadline người dùng đã bấm "Nhắc lại sau".
/// 3. Gửi tóm tắt buổi sáng.
/// </summary>
public class ReminderService(
    IServiceScopeFactory scopeFactory,
    IPushNotificationSender pushSender,
    ILogger<ReminderService> logger) : BackgroundService
{
    private static readonly TimeSpan runInterval = TimeSpan.FromMinutes(1);

    private static readonly TimeZoneInfo fallbackTimeZone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");


    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!pushSender.IsConfigured)
        {
            logger.LogInformation("Chưa cấu hình WebPush:PublicKey / PrivateKey → tắt thông báo nhắc nhở");
            return;
        }

        using var timer = new PeriodicTimer(runInterval);

        do
        {
            try
            {
                await RunOnceAsync(DateTime.UtcNow, stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "Vòng gửi nhắc nhở thất bại");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }


    /// <summary>
    /// Một vòng kiểm tra. Để public để test gọi trực tiếp với thời điểm tự chọn.
    /// Service ngầm không có người đăng nhập, nên mọi truy vấn ở đây phải
    /// IgnoreQueryFilters() và tự lọc theo UserId.
    /// </summary>
    public async Task RunOnceAsync(DateTime now, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var usersWithDevices = await db.Users
            .Where(user => db.PushDevices.IgnoreQueryFilters().Any(device => device.UserId == user.Id))
            .ToListAsync(cancellationToken);

        foreach (var user in usersWithDevices)
        {
            var timeZone = FindTimeZone(user.TimeZoneId);

            await SendDueRemindersAsync(db, user, timeZone, now, cancellationToken);
            await SendSnoozedRemindersAsync(db, user, timeZone, now, cancellationToken);
            await SendDailyDigestAsync(db, user, timeZone, now, cancellationToken);
        }
    }


    // ---------- 1. Nhắc theo mốc ----------

    private async Task SendDueRemindersAsync(
        AppDbContext db, AppUser user, TimeZoneInfo timeZone, DateTime now, CancellationToken cancellationToken)
    {
        // Chỉ xét deadline chưa xong, chưa xóa, hạn trong khoảng có thể cần nhắc
        var earliestDueAt = now - ReminderPlanner.maxLateness;
        var latestDueAt = now.AddDays(31);

        var deadlines = await db.Deadlines
            .IgnoreQueryFilters()
            .Where(d => d.UserId == user.Id && d.CompletedAt == null && d.DeletedAt == null)
            .Where(d => d.DueAt >= earliestDueAt && d.DueAt <= latestDueAt)
            .ToListAsync(cancellationToken);

        var deadlineIds = deadlines.Select(d => d.Id).ToList();

        var sentLogs = await db.ReminderLogs
            .IgnoreQueryFilters()
            .Where(log => deadlineIds.Contains(log.DeadlineId))
            .ToListAsync(cancellationToken);


        foreach (var deadline in deadlines)
        {
            var sentOffsets = sentLogs
                .Where(log => log.DeadlineId == deadline.Id)
                .Select(log => log.OffsetMinutes)
                .ToHashSet();

            var decision = ReminderPlanner.Decide(deadline.DueAt, deadline.ReminderOffsetsMinutes, sentOffsets, now);

            foreach (var offset in decision.OffsetsToMarkSent)
            {
                db.ReminderLogs.Add(new ReminderLog { DeadlineId = deadline.Id, OffsetMinutes = offset, SentAt = now });
            }

            if (decision.OffsetToSend is not null)
            {
                var message = new PushMessage(
                    Title: $"⏰ {deadline.Title}",
                    Body: VietnameseText.FormatReminderBody(deadline.DueAt, now, timeZone),
                    Tag: $"deadline-{deadline.Id}",
                    DeadlineId: deadline.Id);

                await pushSender.SendToUserAsync(db, user.Id, message, cancellationToken);
            }
        }

        // Lưu nhật ký sau khi gửi; lỡ app sập giữa chừng thì lần sau gửi lại, không bị mất lời nhắc
        await db.SaveChangesAsync(cancellationToken);
    }


    // ---------- 2. Nhắc lại sau ----------

    private async Task SendSnoozedRemindersAsync(
        AppDbContext db, AppUser user, TimeZoneInfo timeZone, DateTime now, CancellationToken cancellationToken)
    {
        var snoozedDeadlines = await db.Deadlines
            .IgnoreQueryFilters()
            .Where(d => d.UserId == user.Id && d.CompletedAt == null && d.DeletedAt == null)
            .Where(d => d.SnoozedUntil != null && d.SnoozedUntil <= now)
            .ToListAsync(cancellationToken);

        foreach (var deadline in snoozedDeadlines)
        {
            deadline.SnoozedUntil = null;

            var message = new PushMessage(
                Title: $"🔁 Nhắc lại: {deadline.Title}",
                Body: VietnameseText.FormatReminderBody(deadline.DueAt, now, timeZone),
                Tag: $"deadline-{deadline.Id}",
                DeadlineId: deadline.Id);

            await pushSender.SendToUserAsync(db, user.Id, message, cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
    }


    // ---------- 3. Tóm tắt buổi sáng ----------

    private async Task SendDailyDigestAsync(
        AppDbContext db, AppUser user, TimeZoneInfo timeZone, DateTime now, CancellationToken cancellationToken)
    {
        if (!user.DailyDigestEnabled
            || !ReminderPlanner.ShouldSendDigest(now, timeZone, user.DailyDigestHour, user.LastDigestDate))
        {
            return;
        }

        var localNow = TimeZoneInfo.ConvertTimeFromUtc(now, timeZone);
        var localToday = DateOnly.FromDateTime(localNow);

        // Cuối ngày hôm nay và cuối ngày thứ 7 tính từ hôm nay, theo giờ địa phương → đổi về UTC
        var endOfTodayUtc = TimeZoneInfo.ConvertTimeToUtc(localNow.Date.AddDays(1), timeZone);
        var endOfWeekUtc = TimeZoneInfo.ConvertTimeToUtc(localNow.Date.AddDays(8), timeZone);

        var openDeadlines = db.Deadlines
            .IgnoreQueryFilters()
            .Where(d => d.UserId == user.Id && d.CompletedAt == null && d.DeletedAt == null);

        var dueTodayCount = await openDeadlines.CountAsync(d => d.DueAt < endOfTodayUtc, cancellationToken);
        var dueThisWeekCount = await openDeadlines.CountAsync(d => d.DueAt < endOfWeekUtc, cancellationToken);

        var message = new PushMessage(
            Title: "☀️ Chào buổi sáng",
            Body: VietnameseText.FormatDigestBody(dueTodayCount, dueThisWeekCount),
            Tag: "daily-digest");

        await pushSender.SendToUserAsync(db, user.Id, message, cancellationToken);

        user.LastDigestDate = localToday;
        await db.SaveChangesAsync(cancellationToken);
    }


    private static TimeZoneInfo FindTimeZone(string timeZoneId)
    {
        return TimeZoneInfo.TryFindSystemTimeZoneById(timeZoneId, out var timeZone) ? timeZone : fallbackTimeZone;
    }
}
