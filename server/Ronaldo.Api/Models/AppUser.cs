namespace Ronaldo.Api.Models;

/// <summary>
/// Một người dùng, tạo tự động ở lần đầu đăng nhập bằng Google.
/// </summary>
public class AppUser
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>Mã định danh cố định Google cấp cho tài khoản (claim "sub").</summary>
    public string GoogleSubject { get; set; } = "";

    public string Email { get; set; } = "";

    public string DisplayName { get; set; } = "";

    /// <summary>
    /// Đổi giá trị này là mọi cookie đăng nhập cũ hết hiệu lực
    /// (dùng cho "Đăng xuất khỏi mọi thiết bị").
    /// </summary>
    public string SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
