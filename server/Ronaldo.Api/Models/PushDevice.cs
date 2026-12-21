namespace Ronaldo.Api.Models;

/// <summary>
/// Một thiết bị (trình duyệt) đã bật thông báo. Mỗi máy tính / điện thoại là một dòng.
/// Ba trường Endpoint, P256dh, Auth do trình duyệt cấp khi đăng ký nhận push.
/// </summary>
public class PushDevice
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    public string Endpoint { get; set; } = "";

    public string P256dh { get; set; } = "";

    public string Auth { get; set; } = "";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
