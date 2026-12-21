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

    /// <summary>Có giá trị nghĩa là đã xong.</summary>
    public DateTime? CompletedAt { get; set; }

    /// <summary>Có giá trị nghĩa là đang ở thùng rác. Sau 30 ngày bị xóa hẳn.</summary>
    public DateTime? DeletedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
