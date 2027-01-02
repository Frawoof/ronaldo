using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Chạy ngầm mỗi phút:
/// 1. Gửi lời nhắc theo các mốc của từng deadline (trước 1 ngày, trước 1 giờ...).
/// 2. Gửi lại các deadline người dùng đã bấm "Nhắc lại sau".
/// 3. Gửi tóm tắt buổi sáng.
/// 4. Nhắc các việc trong mục Phong độ, nhắc cập nhật số km, và nhắc ngày tập.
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
            await SendHabitRemindersAsync(db, user, timeZone, now, cancellationToken);
            await SendMeterRemindersAsync(db, user, timeZone, now, cancellationToken);
            await SendWorkoutReminderAsync(db, user, timeZone, now, cancellationToken);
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
            || !ReminderPlanner.ShouldSendDigest(now, timeZone, user.DailyDigestHour, user.DailyDigestMinute, user.LastDigestDate))
        {
            return;
        }

        var localToday = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(now, timeZone));
        var message = await DigestBuilder.BuildAsync(db, user.Id, timeZone, now, cancellationToken);

        await pushSender.SendToUserAsync(db, user.Id, message, cancellationToken);

        user.LastDigestDate = localToday;
        await db.SaveChangesAsync(cancellationToken);
    }


    // ---------- 4. Phong độ ----------

    private async Task SendHabitRemindersAsync(
        AppDbContext db, AppUser user, TimeZoneInfo timeZone, DateTime now, CancellationToken cancellationToken)
    {
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(now, timeZone);
        var today = DateOnly.FromDateTime(localNow);
        var nowMinutes = localNow.Hour * 60 + localNow.Minute;

        // Chưa tới giờ nhắc thì khỏi tải, vì vòng này chạy mỗi phút
        var habits = await db.Habits
            .IgnoreQueryFilters()
            .Where(h => h.UserId == user.Id && h.ReminderMinutes != null && h.ReminderMinutes <= nowMinutes)
            .Where(h => h.Schedule != HabitSchedule.Meter)
            .Where(h => h.LastReminderDate != today || h.LastFollowUpDate != today)
            .ToListAsync(cancellationToken);

        foreach (var habit in habits)
        {
            var kind = HabitReminderPlanner.Decide(
                habit.ReminderMinutes!.Value, nowMinutes, today, habit.LastReminderDate, habit.LastFollowUpDate);

            if (kind == HabitReminderKind.None || !HabitCalendar.NeedsDoing(habit, today))
            {
                continue;
            }

            habit.LastReminderDate = today;

            if (kind == HabitReminderKind.FollowUp)
            {
                habit.LastFollowUpDate = today;
            }

            var message = new PushMessage(
                Title: $"{habit.Icon} {habit.Name}".Trim(),
                Body: kind == HabitReminderKind.FollowUp ? "Hôm nay vẫn chưa tick, đừng để đứt chuỗi nhé." : "Tới giờ rồi, làm xong nhớ tick.",
                Tag: $"habit-{habit.Id}",
                HabitCheck: new HabitCheckTarget(habit.Id, today));

            await pushSender.SendToUserAsync(db, user.Id, message, cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
    }


    /// <summary>
    /// Việc theo số: tới mốc (hoặc đoán là đã tới) thì nhắc 3 ngày một lần.
    /// Chưa tới mốc mà lâu không ghi số thì nhắc cập nhật, mỗi đồng hồ một thông báo.
    /// </summary>
    private async Task SendMeterRemindersAsync(
        AppDbContext db, AppUser user, TimeZoneInfo timeZone, DateTime now, CancellationToken cancellationToken)
    {
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(now, timeZone);
        var today = DateOnly.FromDateTime(localNow);
        var nowMinutes = localNow.Hour * 60 + localNow.Minute;

        var habits = await db.Habits
            .IgnoreQueryFilters()
            .Where(h => h.UserId == user.Id && h.Schedule == HabitSchedule.Meter)
            .Where(h => h.ReminderMinutes != null && h.ReminderMinutes <= nowMinutes && h.LastReminderDate != today)
            .ToListAsync(cancellationToken);

        if (habits.Count == 0) return;

        var meters = await db.Meters
            .IgnoreQueryFilters()
            .Where(m => m.UserId == user.Id)
            .ToDictionaryAsync(m => m.Id, cancellationToken);

        foreach (var habit in habits)
        {
            var meter = meters[habit.MeterId!.Value];
            var latest = MeterCalculator.Latest(meter);

            if (MeterCalculator.IsDue(habit, meter, today))
            {
                if (!HabitReminderPlanner.CanRemindMeter(habit.ReminderMinutes!.Value, nowMinutes, today, habit.LastReminderDate)) continue;

                habit.LastReminderDate = today;

                await pushSender.SendToUserAsync(db, user.Id, new PushMessage(
                    Title: $"{habit.Icon} {habit.Name}".Trim(),
                    Body: $"{meter.Name}: tới lúc làm rồi. Xem đồng hồ, làm xong thì ghi lại số {meter.Unit}.",
                    Tag: $"habit-{habit.Id}"), cancellationToken);
            }
            else if (latest is not null
                && today.DayNumber - latest.Date.DayNumber >= MeterCalculator.staleDays
                && HabitReminderPlanner.CanRemindMeter(
                    habit.ReminderMinutes!.Value, nowMinutes, today, meter.LastAskDate, MeterCalculator.staleDays))
            {
                meter.LastAskDate = today;

                await pushSender.SendToUserAsync(db, user.Id, new PushMessage(
                    Title: $"{meter.Name}: cập nhật số {meter.Unit}",
                    Body: $"Số ghi gần nhất là {MeterCalculator.Format(latest.Value)} {meter.Unit}, từ ngày {latest.Date:dd/MM}.",
                    Tag: $"meter-{meter.Id}"), cancellationToken);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }


    /// <summary>Ngày tập mà chưa ghi buổi tập: nhắc đúng giờ, tối nhắc thêm một lần.</summary>
    private async Task SendWorkoutReminderAsync(
        AppDbContext db, AppUser user, TimeZoneInfo timeZone, DateTime now, CancellationToken cancellationToken)
    {
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(now, timeZone);
        var today = DateOnly.FromDateTime(localNow);
        var nowMinutes = localNow.Hour * 60 + localNow.Minute;

        var plan = await db.WorkoutPlans
            .IgnoreQueryFilters()
            .Where(p => p.UserId == user.Id && p.ReminderMinutes != null && p.ReminderMinutes <= nowMinutes)
            .Where(p => p.LastReminderDate != today || p.LastFollowUpDate != today)
            .SingleOrDefaultAsync(cancellationToken);

        if (plan is null || !WorkoutCalendar.IsTrainingDay(plan, today)) return;

        var kind = HabitReminderPlanner.Decide(
            plan.ReminderMinutes!.Value, nowMinutes, today, plan.LastReminderDate, plan.LastFollowUpDate);

        if (kind == HabitReminderKind.None) return;

        var lastSession = await db.WorkoutSessions
            .IgnoreQueryFilters()
            .Where(s => s.UserId == user.Id && s.Date <= today)
            .OrderByDescending(s => s.Date)
            .Select(s => new { s.Date, s.WorkoutId })
            .FirstOrDefaultAsync(cancellationToken);

        if (lastSession?.Date == today) return;

        var workouts = await db.Workouts
            .IgnoreQueryFilters()
            .Where(w => w.UserId == user.Id)
            .OrderBy(w => w.SortOrder)
            .ToListAsync(cancellationToken);

        plan.LastReminderDate = today;

        if (kind == HabitReminderKind.FollowUp)
        {
            plan.LastFollowUpDate = today;
        }

        await pushSender.SendToUserAsync(db, user.Id, new PushMessage(
            Title: $"🏋️ Hôm nay tập: {WorkoutCalendar.NextWorkout(workouts, lastSession?.WorkoutId)?.Name}",
            Body: kind == HabitReminderKind.FollowUp ? "Chưa thấy ghi buổi tập. Bận thì bấm \"Nghỉ hôm nay\" để giữ chuỗi." : "Tới giờ tập rồi.",
            Tag: "workout"), cancellationToken);

        await db.SaveChangesAsync(cancellationToken);
    }


    public static TimeZoneInfo FindTimeZone(string timeZoneId)
    {
        return TimeZoneInfo.TryFindSystemTimeZoneById(timeZoneId, out var timeZone) ? timeZone : fallbackTimeZone;
    }
}
