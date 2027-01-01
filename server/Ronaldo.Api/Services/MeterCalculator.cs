using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services;

/// <summary>Các phép tính trên số đồng hồ. Không đụng tới database, để dễ test.</summary>
public static class MeterCalculator
{
    /// <summary>Chỉ xem các số trong khoảng này, để tốc độ đi sát với hiện tại.</summary>
    private const int recentDays = 90;

    /// <summary>Hai số cách nhau ít ngày quá thì chưa đoán được tốc độ.</summary>
    private const int minSpanDays = 3;

    /// <summary>Lâu hơn mức này chưa ghi số thì nhắc cập nhật.</summary>
    public const int staleDays = 14;


    public static MeterReading? Latest(Meter meter) => meter.Readings.MaxBy(reading => reading.Date);


    /// <summary>Trung bình mỗi ngày tăng bao nhiêu. Null = chưa đủ số để đoán.</summary>
    public static double? PerDay(Meter meter)
    {
        var latest = Latest(meter);

        if (latest is null) return null;

        // Ít ghi số thì lấy số gần nhất nằm ngoài khoảng, còn hơn là không đoán được
        var usable = meter.Readings.Where(reading => latest.Date.DayNumber - reading.Date.DayNumber >= minSpanDays).ToList();
        var first = usable.Where(reading => latest.Date.DayNumber - reading.Date.DayNumber <= recentDays).MinBy(reading => reading.Date)
            ?? usable.MaxBy(reading => reading.Date);

        if (first is null || latest.Value <= first.Value) return null;

        return (double)(latest.Value - first.Value) / (latest.Date.DayNumber - first.Date.DayNumber);
    }


    /// <summary>Số đoán cho hôm nay: số ghi gần nhất cộng phần đã đi thêm từ đó.</summary>
    public static int? EstimateOn(Meter meter, DateOnly today)
    {
        var latest = Latest(meter);

        return latest is null
            ? null
            : latest.Value + (int)((PerDay(meter) ?? 0) * Math.Max(0, today.DayNumber - latest.Date.DayNumber));
    }


    /// <summary>Ghi số cho một ngày (ghi đè số cũ của ngày đó). Trả về lời báo lỗi, hoặc null nếu ghi được.</summary>
    public static string? SetReading(Meter meter, DateOnly date, int value)
    {
        var before = meter.Readings.Where(reading => reading.Date < date).MaxBy(reading => reading.Date);
        var after = meter.Readings.Where(reading => reading.Date > date).MinBy(reading => reading.Date);

        if (before is not null && value < before.Value)
        {
            return $"Số phải từ {Format(before.Value)} trở lên (đã ghi ngày {before.Date:dd/MM/yyyy}).";
        }

        if (after is not null && value > after.Value)
        {
            return $"Số phải từ {Format(after.Value)} trở xuống (đã ghi ngày {after.Date:dd/MM/yyyy}).";
        }

        meter.Readings.RemoveAll(reading => reading.Date == date);
        meter.Readings.Add(new MeterReading { Date = date, Value = value });

        return null;
    }


    /// <summary>Việc theo số đã tới mốc chưa, tính cả phần đoán và giới hạn số tháng.</summary>
    public static bool IsDue(Habit habit, Meter meter, DateOnly today)
    {
        var lastCheck = habit.Checks.MaxBy(check => check.Date);
        var lastDate = lastCheck?.Date ?? habit.StartDate;
        var lastValue = lastCheck?.Value ?? habit.StartValue;

        var isPastMonths = habit.EveryMonths is { } months && today >= lastDate.AddMonths(months);

        return isPastMonths || EstimateOn(meter, today) >= lastValue + habit.EveryAmount;
    }


    /// <summary>12340 → "12.340"</summary>
    public static string Format(int value) => value.ToString("#,##0", System.Globalization.CultureInfo.InvariantCulture).Replace(',', '.');
}
