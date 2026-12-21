namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Quyết định mốc nhắc nào cần gửi ngay bây giờ. Không đụng tới database, để dễ test.
/// </summary>
public static class ReminderPlanner
{
    /// <summary>
    /// Server ngủ / mất mạng một lúc thì vẫn gửi bù, nhưng trễ quá 6 giờ thì bỏ
    /// (nhắc "còn 1 ngày" lúc chỉ còn 2 giờ là vô nghĩa và gây rối).
    /// </summary>
    public static readonly TimeSpan maxLateness = TimeSpan.FromHours(6);


    /// <summary>
    /// Kết quả: mốc cần gửi lời nhắc (null = không gửi gì) và các mốc cần đánh dấu "đã xử lý".
    /// Nhiều mốc cùng tới hạn một lúc (ví dụ tạo deadline sát giờ) thì chỉ gửi
    /// một thông báo cho mốc gần hạn nhất, các mốc còn lại đánh dấu luôn để không gửi dồn.
    /// </summary>
    public record ReminderDecision(int? OffsetToSend, IReadOnlyList<int> OffsetsToMarkSent);


    public static ReminderDecision Decide(
        DateTime dueAt,
        IReadOnlyCollection<int> reminderOffsetsMinutes,
        IReadOnlySet<int> alreadySentOffsets,
        DateTime now)
    {
        var reachedOffsets = reminderOffsetsMinutes
            .Where(offset => !alreadySentOffsets.Contains(offset))
            .Where(offset => dueAt.AddMinutes(-offset) <= now)
            .ToList();

        if (reachedOffsets.Count == 0)
        {
            return new ReminderDecision(null, []);
        }

        // Mốc gần hạn nhất trong các mốc đã tới (số phút nhỏ nhất)
        var closestOffset = reachedOffsets.Min();
        var isTooLate = now - dueAt.AddMinutes(-closestOffset) > maxLateness;

        return new ReminderDecision(isTooLate ? null : closestOffset, reachedOffsets);
    }


    /// <summary>
    /// Có nên gửi tóm tắt cho người dùng bây giờ không (giờ:phút đã chọn, theo giờ địa phương).
    /// Chỉ gửi trong 3 giờ kể từ giờ đã chọn, để server ngủ dậy muộn cũng không gửi lúc nửa đêm.
    /// </summary>
    public static bool ShouldSendDigest(
        DateTime nowUtc,
        TimeZoneInfo timeZone,
        int digestHour,
        int digestMinute,
        DateOnly? lastDigestDate)
    {
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(nowUtc, timeZone);
        var localToday = DateOnly.FromDateTime(localNow);

        var scheduledAt = localNow.Date.AddHours(digestHour).AddMinutes(digestMinute);
        var isInWindow = localNow >= scheduledAt && localNow < scheduledAt.AddHours(3);

        return isInWindow && lastDigestDate != localToday;
    }
}
