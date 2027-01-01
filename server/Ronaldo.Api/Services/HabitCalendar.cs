using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services;

/// <summary>
/// Hôm nay việc này có phải làm không. Cùng quy tắc với client/src/utils/habits.ts:
/// đổi ở đây thì đổi cả bên đó.
/// </summary>
public static class HabitCalendar
{
    public static bool IsPausedOn(Habit habit, DateOnly date)
    {
        return habit.Pauses.Any(pause => date >= pause.From && (pause.ResumedOn is null || date < pause.ResumedOn));
    }


    /// <summary>Tới hạn mà hôm nay chưa tick. Việc theo số thì xem MeterCalculator.IsDue.</summary>
    public static bool NeedsDoing(Habit habit, DateOnly today)
    {
        if (habit.Schedule == HabitSchedule.Meter || today < habit.StartDate || IsPausedOn(habit, today) || habit.Checks.Any(check => check.Date == today))
        {
            return false;
        }

        if (habit.Schedule == HabitSchedule.Weekdays)
        {
            return habit.Weekdays.Contains((int)today.DayOfWeek);
        }

        var lastCheck = habit.Checks.Where(check => check.Date < today).Select(check => (DateOnly?)check.Date).Max();

        if (lastCheck is null)
        {
            return true;
        }

        // Đếm số ngày đã qua từ lần làm gần nhất, bỏ các ngày tạm dừng
        var activeDays = 0;

        for (var date = lastCheck.Value.AddDays(1); date <= today && activeDays < habit.IntervalDays; date = date.AddDays(1))
        {
            if (!IsPausedOn(habit, date)) activeDays++;
        }

        return activeDays >= habit.IntervalDays;
    }
}
