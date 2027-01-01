namespace Ronaldo.Api.Models;

/// <summary>
/// Một đồng hồ đếm, ví dụ số km của xe. Nhiều việc (thay dầu, thay lốp...) dùng chung một đồng hồ.
/// </summary>
public class Meter
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    /// <summary>Ví dụ "Xe Wave".</summary>
    public string Name { get; set; } = "";

    /// <summary>Ví dụ "km".</summary>
    public string Unit { get; set; } = "";

    /// <summary>Các lần ghi số, mỗi ngày tối đa một số. Ngày sau không nhỏ hơn ngày trước.</summary>
    public List<MeterReading> Readings { get; set; } = [];

    /// <summary>Ngày gần nhất đã nhắc cập nhật số.</summary>
    public DateOnly? LastAskDate { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}


public class MeterReading
{
    public DateOnly Date { get; set; }

    public int Value { get; set; }
}
