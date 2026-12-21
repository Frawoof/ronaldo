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


    // ---------- Cài đặt thông báo ----------

    /// <summary>Múi giờ của người dùng (IANA), dùng để gửi tóm tắt buổi sáng đúng giờ.</summary>
    public string TimeZoneId { get; set; } = "Asia/Ho_Chi_Minh";

    public bool DailyDigestEnabled { get; set; } = true;

    /// <summary>Giờ gửi tóm tắt buổi sáng (0–23) theo giờ địa phương.</summary>
    public int DailyDigestHour { get; set; } = 7;

    /// <summary>Phút của giờ gửi tóm tắt (0–59), ví dụ 7:30 → giờ 7, phút 30.</summary>
    public int DailyDigestMinute { get; set; }

    /// <summary>Ngày (theo giờ địa phương) đã gửi tóm tắt gần nhất, để mỗi ngày chỉ gửi 1 lần.</summary>
    public DateOnly? LastDigestDate { get; set; }
}
