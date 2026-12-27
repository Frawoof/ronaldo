namespace Ronaldo.Api.Models;

/// <summary>
/// Tag / môn học có màu, mỗi người dùng có bộ tag riêng.
/// </summary>
public class Tag
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    public string Name { get; set; } = "";

    /// <summary>Mã màu dạng "#rrggbb".</summary>
    public string Color { get; set; } = "#e8b931";

    /// <summary>Bảng điểm của môn; rỗng = chưa dùng.</summary>
    public List<GradeItem> Grades { get; set; } = [];

    /// <summary>Điểm cả môn muốn đạt (hệ 10).</summary>
    public decimal? TargetScore { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
