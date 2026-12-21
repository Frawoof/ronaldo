namespace Ronaldo.Api.Models;

/// <summary>
/// Chủ deadline chia sẻ cho một người dùng khác xem (chỉ xem, không sửa được).
/// </summary>
public class DeadlineShare
{
    public Guid DeadlineId { get; set; }

    public Guid SharedWithUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Deadline? Deadline { get; set; }
}
