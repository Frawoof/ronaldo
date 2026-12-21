using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Soạn nội dung tóm tắt: hôm nay có mấy deadline, tuần này mấy, có bài kiểm tra nào không.
/// Dùng chung cho lịch gửi tự động (ReminderService) và nút "Gửi thử tóm tắt".
/// </summary>
public static class DigestBuilder
{
    public static async Task<PushMessage> BuildAsync(
        AppDbContext db, Guid userId, TimeZoneInfo timeZone, DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(nowUtc, timeZone);

        // Cuối ngày hôm nay và cuối ngày thứ 7 tính từ hôm nay, theo giờ địa phương → đổi về UTC
        var endOfTodayUtc = TimeZoneInfo.ConvertTimeToUtc(localNow.Date.AddDays(1), timeZone);
        var endOfWeekUtc = TimeZoneInfo.ConvertTimeToUtc(localNow.Date.AddDays(8), timeZone);

        // Có thể chạy từ service ngầm (không có người đăng nhập) nên lọc user bằng tay
        var openDeadlines = db.Deadlines
            .IgnoreQueryFilters()
            .Where(d => d.UserId == userId && d.CompletedAt == null && d.DeletedAt == null);

        var dueTodayCount = await openDeadlines.CountAsync(d => d.DueAt < endOfTodayUtc, cancellationToken);
        var dueThisWeekCount = await openDeadlines.CountAsync(d => d.DueAt < endOfWeekUtc, cancellationToken);

        var examsThisWeekCount = await openDeadlines.CountAsync(
            d => d.Kind == DeadlineKind.Exam && d.DueAt >= nowUtc && d.DueAt < endOfWeekUtc,
            cancellationToken);

        var greeting = localNow.Hour switch
        {
            < 11 => "☀️ Chào buổi sáng",
            < 14 => "🌤️ Chào buổi trưa",
            < 18 => "🌇 Chào buổi chiều",
            _ => "🌙 Chào buổi tối",
        };

        return new PushMessage(
            Title: greeting,
            Body: VietnameseText.FormatDigestBody(dueTodayCount, dueThisWeekCount, examsThisWeekCount),
            Tag: "daily-digest");
    }
}
