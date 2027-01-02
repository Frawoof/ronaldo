using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

public record SaveWorkoutRequest(Guid? Id, string? Name, List<WorkoutExercise>? Exercises);


/// <param name="CycleStart">Ngày tập thứ nhất của chu kỳ; chỉ dùng khi không tập theo thứ.</param>
public record SaveWorkoutPlanRequest(
    List<int>? Weekdays,
    int TrainDays,
    int RestDays,
    DateOnly CycleStart,
    int? ReminderMinutes,
    List<SaveWorkoutRequest>? Workouts);


public record SaveWorkoutSessionRequest(Guid? WorkoutId, string? WorkoutName, string? Note, List<SessionExercise>? Exercises);


public record WorkoutPlanResponse(List<WorkoutPhase> Phases, List<DateOnly> SkippedDates, List<HabitPause> Pauses, int? ReminderMinutes);


public record WorkoutResponse(Guid Id, string Name, List<WorkoutExercise> Exercises);


public record WorkoutSessionResponse(DateOnly Date, Guid? WorkoutId, string WorkoutName, string Note, List<SessionExercise> Exercises);


/// <summary>Toàn bộ dữ liệu của tab Thể dục. Plan = null: chưa lập lịch.</summary>
public record WorkoutDataResponse(WorkoutPlanResponse? Plan, List<WorkoutResponse> Workouts, List<WorkoutSessionResponse> Sessions);


public static class WorkoutRules
{
    private const int maxNameLength = 60;

    private const int maxNoteLength = 1000;

    private const int maxCycleDays = 14;

    private const int maxWorkouts = 14;

    private const int maxExercises = 30;

    private const int maxSets = 20;


    public static Dictionary<string, string[]> Validate(SaveWorkoutPlanRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        var workouts = request.Workouts ?? [];

        if (request.Weekdays is { Count: > 0 } weekdays)
        {
            if (weekdays.Any(day => day is < 0 or > 6)) errors["schedule"] = ["Thứ trong tuần không hợp lệ."];
        }
        else if (request.TrainDays is < 1 or > maxCycleDays || request.RestDays is < 0 or > maxCycleDays)
        {
            errors["schedule"] = [$"Số ngày tập từ 1 đến {maxCycleDays}, số ngày nghỉ từ 0 đến {maxCycleDays}."];
        }

        if (request.ReminderMinutes is < 0 or >= 24 * 60)
        {
            errors["reminderMinutes"] = ["Giờ nhắc không hợp lệ."];
        }

        if (workouts.Count is 0 or > maxWorkouts)
        {
            errors["workouts"] = [$"Cần từ 1 đến {maxWorkouts} buổi tập."];
        }
        else if (workouts.Any(workout => !IsName(workout.Name)))
        {
            errors["workouts"] = [$"Mỗi buổi tập cần có tên, tối đa {maxNameLength} ký tự."];
        }
        else if (workouts.Any(workout => (workout.Exercises ?? []).Count > maxExercises
            || (workout.Exercises ?? []).Any(exercise => !IsName(exercise.Name) || exercise.Sets is < 1 or > maxSets || exercise.Reps is null or { Length: > 20 })))
        {
            errors["workouts"] = [$"Mỗi bài tập cần có tên và từ 1 đến {maxSets} hiệp."];
        }

        return errors;
    }


    public static Dictionary<string, string[]> Validate(SaveWorkoutSessionRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        var exercises = request.Exercises ?? [];

        if (!IsName(request.WorkoutName) || (request.Note ?? "").Length > maxNoteLength)
        {
            errors["workoutName"] = ["Tên buổi tập hoặc ghi chú không hợp lệ."];
        }

        if (exercises.Count > maxExercises || exercises.Any(exercise => !IsName(exercise.Name) || exercise.Sets is null or { Count: > maxSets }))
        {
            errors["exercises"] = [$"Mỗi bài tập cần có tên, tối đa {maxSets} hiệp."];
        }
        else if (exercises.SelectMany(exercise => exercise.Sets).Any(set => set.Weight is < 0 or > 1000 || set.Reps is < 0 or > 1000))
        {
            errors["exercises"] = ["Mức tạ hoặc số lần không hợp lệ."];
        }

        return errors;
    }


    private static bool IsName(string? name) => (name?.Trim() ?? "").Length is > 0 and <= maxNameLength;
}
