namespace Ronaldo.Api.Models;

/// <summary>
/// Ghi lại mốc nhắc nào của deadline nào đã gửi, để không gửi trùng.
/// Ví dụ (deadline X, 60) nghĩa là đã gửi lời nhắc "còn 1 giờ" cho X.
/// </summary>
public class ReminderLog
{
    public Guid DeadlineId { get; set; }

    public int OffsetMinutes { get; set; }

    public DateTime SentAt { get; set; } = DateTime.UtcNow;

    public Deadline? Deadline { get; set; }
}
