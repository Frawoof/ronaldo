namespace Ronaldo.Api.Models;

/// <summary>
/// Một cột điểm của môn, ví dụ "Giữa kỳ" chiếm 40%. Lưu chung trong cột JSON của Tag.
/// </summary>
public class GradeItem
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Name { get; set; } = "";

    /// <summary>Phần trăm trong điểm cả môn (0–100).</summary>
    public decimal Weight { get; set; }

    /// <summary>Điểm hệ 10. Null = chưa có điểm.</summary>
    public decimal? Score { get; set; }
}
