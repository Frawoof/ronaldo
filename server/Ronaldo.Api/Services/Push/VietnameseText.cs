namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Câu chữ tiếng Việt cho thông báo.
/// </summary>
public static class VietnameseText
{
    /// <summary>"2 ngày 3 giờ", "45 phút"...</summary>
    public static string FormatDuration(TimeSpan duration)
    {
        var totalMinutes = Math.Max((int)Math.Round(duration.TotalMinutes), 1);

        var days = totalMinutes / (24 * 60);
        var hours = totalMinutes % (24 * 60) / 60;
        var minutes = totalMinutes % 60;

        if (days > 0)
        {
            return hours > 0 ? $"{days} ngày {hours} giờ" : $"{days} ngày";
        }

        if (hours > 0)
        {
            return minutes > 0 ? $"{hours} giờ {minutes} phút" : $"{hours} giờ";
        }

        return $"{minutes} phút";
    }


    /// <summary>"Còn 1 giờ · hạn 23:59" hoặc "Đã quá hạn 10 phút".</summary>
    public static string FormatReminderBody(DateTime dueAtUtc, DateTime nowUtc, TimeZoneInfo timeZone)
    {
        var localDueAt = TimeZoneInfo.ConvertTimeFromUtc(dueAtUtc, timeZone);
        var timeLeft = dueAtUtc - nowUtc;

        if (timeLeft <= TimeSpan.Zero)
        {
            return $"Đã quá hạn {FormatDuration(-timeLeft)} (hạn {localDueAt:HH:mm dd/MM})";
        }

        return $"Còn {FormatDuration(timeLeft)} · hạn {localDueAt:HH:mm dd/MM}";
    }


    public static string FormatDigestBody(int dueTodayCount, int dueThisWeekCount, int examsThisWeekCount = 0)
    {
        if (dueTodayCount == 0 && dueThisWeekCount == 0)
        {
            return "Hôm nay và cả tuần này đều trống. Tận hưởng nhé!";
        }

        var examText = examsThisWeekCount > 0 ? $" Có {examsThisWeekCount} bài kiểm tra trong tuần." : "";

        return $"Hôm nay có {dueTodayCount} deadline, tuần này có {dueThisWeekCount}.{examText}";
    }
}
