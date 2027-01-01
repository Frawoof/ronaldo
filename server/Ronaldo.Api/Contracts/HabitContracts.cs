using System.Text.RegularExpressions;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

public record SaveHabitRequest(
    string? Name,
    string? Icon,
    string? Color,
    HabitSchedule Schedule,
    List<int>? Weekdays,
    int IntervalDays,
    DateOnly StartDate,
    int? ReminderMinutes);


public record PauseHabitRequest(bool IsPaused);


public record HabitResponse(
    Guid Id,
    string Name,
    string Icon,
    string Color,
    HabitSchedule Schedule,
    List<int> Weekdays,
    int IntervalDays,
    DateOnly StartDate,
    int? ReminderMinutes,
    List<HabitPause> Pauses,
    List<DateOnly> CheckedDates)
{
    public static HabitResponse FromEntity(Habit habit) => new(
        habit.Id,
        habit.Name,
        habit.Icon,
        habit.Color,
        habit.Schedule,
        habit.Weekdays,
        habit.IntervalDays,
        habit.StartDate,
        habit.ReminderMinutes,
        habit.Pauses,
        habit.Checks.Select(check => check.Date).Order().ToList());
}


public static partial class SaveHabitRequestValidator
{
    public const int maxNameLength = 100;

    private const int maxIconLength = 16;

    private const int minIntervalDays = 2;

    private const int maxIntervalDays = 365;


    public static Dictionary<string, string[]> Validate(SaveHabitRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        var name = request.Name?.Trim() ?? "";

        if (name.Length is 0 or > maxNameLength)
        {
            errors["name"] = [$"Tên cần từ 1 đến {maxNameLength} ký tự."];
        }

        if ((request.Icon ?? "").Length > maxIconLength)
        {
            errors["icon"] = ["Biểu tượng không hợp lệ."];
        }

        if (request.Color is null || !HexColorPattern().IsMatch(request.Color))
        {
            errors["color"] = ["Màu phải có dạng #rrggbb."];
        }

        if (request.Schedule == HabitSchedule.Weekdays
            && (request.Weekdays is null or { Count: 0 } || request.Weekdays.Any(day => day is < 0 or > 6)))
        {
            errors["weekdays"] = ["Chọn ít nhất một thứ trong tuần."];
        }

        if (request.Schedule == HabitSchedule.Interval && request.IntervalDays is < minIntervalDays or > maxIntervalDays)
        {
            errors["intervalDays"] = [$"Số ngày phải từ {minIntervalDays} đến {maxIntervalDays}."];
        }

        if (request.ReminderMinutes is < 0 or >= 24 * 60)
        {
            errors["reminderMinutes"] = ["Giờ nhắc không hợp lệ."];
        }

        if (!Enum.IsDefined(request.Schedule) || request.StartDate.Year is < 2000 or > 2200)
        {
            errors["schedule"] = ["Lịch không hợp lệ."];
        }

        return errors;
    }


    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColorPattern();
}
