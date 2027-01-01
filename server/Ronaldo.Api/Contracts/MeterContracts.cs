using Ronaldo.Api.Models;
using Ronaldo.Api.Services;

namespace Ronaldo.Api.Contracts;

public record SaveMeterRequest(string? Name, string? Unit);


public record CreateMeterRequest(string? Name, string? Unit, DateOnly Date, int Value);


public record MeterValueRequest(int Value);


/// <param name="PerDay">Trung bình mỗi ngày tăng bao nhiêu, null = chưa đủ số để đoán.</param>
public record MeterResponse(Guid Id, string Name, string Unit, List<MeterReading> Readings, double? PerDay)
{
    public static MeterResponse FromEntity(Meter meter) => new(
        meter.Id, meter.Name, meter.Unit, meter.Readings.OrderBy(reading => reading.Date).ToList(), MeterCalculator.PerDay(meter));
}


public static class MeterRules
{
    public const int maxNameLength = 60;

    public const int maxUnitLength = 12;

    public const int maxValue = 10_000_000;


    public static Dictionary<string, string[]> Validate(string? name, string? unit, int value = 0)
    {
        var errors = new Dictionary<string, string[]>();

        if ((name?.Trim() ?? "").Length is 0 or > maxNameLength)
        {
            errors["name"] = [$"Tên cần từ 1 đến {maxNameLength} ký tự."];
        }

        if ((unit?.Trim() ?? "").Length is 0 or > maxUnitLength)
        {
            errors["unit"] = [$"Đơn vị cần từ 1 đến {maxUnitLength} ký tự."];
        }

        if (value is < 0 or > maxValue)
        {
            errors["value"] = ["Số không hợp lệ."];
        }

        return errors;
    }
}
