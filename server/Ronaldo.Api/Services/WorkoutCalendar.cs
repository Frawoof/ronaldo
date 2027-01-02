using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services;

/// <summary>
/// Một ngày là ngày tập hay ngày nghỉ, và tới lượt buổi nào. Cùng quy tắc với client/src/utils/workouts.ts:
/// đổi ở đây thì đổi cả bên đó.
/// </summary>
public static class WorkoutCalendar
{
    public static bool IsTrainingDay(WorkoutPlan plan, DateOnly date)
    {
        var isPaused = plan.Pauses.Any(pause => date >= pause.From && (pause.ResumedOn is null || date < pause.ResumedOn));
        var phase = plan.Phases.LastOrDefault(item => item.From <= date);

        if (isPaused || phase is null || plan.SkippedDates.Contains(date))
        {
            return false;
        }

        if (phase.Weekdays.Count > 0)
        {
            return phase.Weekdays.Contains((int)date.DayOfWeek);
        }

        var cycleLength = phase.TrainDays + phase.RestDays;
        var dayInCycle = (date.DayNumber - phase.CycleStart.DayNumber) % cycleLength;

        return (dayInCycle < 0 ? dayInCycle + cycleLength : dayInCycle) < phase.TrainDays;
    }


    /// <summary>Buổi đứng sau buổi tập gần nhất; hết vòng thì quay lại buổi đầu.</summary>
    public static Workout? NextWorkout(IReadOnlyList<Workout> workouts, Guid? lastWorkoutId)
    {
        if (workouts.Count == 0) return null;

        var lastIndex = workouts.ToList().FindIndex(workout => workout.Id == lastWorkoutId);

        return workouts[(lastIndex + 1) % workouts.Count];
    }
}
