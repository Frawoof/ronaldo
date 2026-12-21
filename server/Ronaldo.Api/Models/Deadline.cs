namespace Ronaldo.Api.Models;

/// <summary>
/// Một deadline của một người dùng.
/// Mọi mốc thời gian lưu theo UTC; trình duyệt tự đổi sang giờ máy.
/// </summary>
public class Deadline
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>Chủ sở hữu. Luôn lấy từ cookie đăng nhập, không bao giờ từ request.</summary>
    public Guid UserId { get; set; }

    public string Title { get; set; } = "";

    public string? Note { get; set; }

    /// <summary>Link đính kèm (đề bài, link nộp bài). Chỉ chấp nhận https://.</summary>
    public string? Link { get; set; }

    public DateTime DueAt { get; set; }

    public DeadlinePriority Priority { get; set; } = DeadlinePriority.Normal;

    public DeadlineKind Kind { get; set; } = DeadlineKind.Assignment;

    /// <summary>Tag / môn học (không bắt buộc).</summary>
    public Guid? TagId { get; set; }

    public DeadlineRecurrence Recurrence { get; set; } = DeadlineRecurrence.None;

    /// <summary>
    /// Nhắc trước bao nhiêu phút. Mặc định: trước 1 ngày và trước 1 giờ.
    /// </summary>
    public List<int> ReminderOffsetsMinutes { get; set; } = [1440, 60];

    /// <summary>Người dùng bấm "Nhắc lại sau" trên thông báo → gửi lại vào lúc này.</summary>
    public DateTime? SnoozedUntil { get; set; }

    /// <summary>Các bước nhỏ, lưu thành một cột JSON.</summary>
    public List<ChecklistItem> Checklist { get; set; } = [];

    /// <summary>Có giá trị nghĩa là đã xong.</summary>
    public DateTime? CompletedAt { get; set; }

    /// <summary>Có giá trị nghĩa là đang ở thùng rác. Sau 30 ngày bị xóa hẳn.</summary>
    public DateTime? DeletedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
