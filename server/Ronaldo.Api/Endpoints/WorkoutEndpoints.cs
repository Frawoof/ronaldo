using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API tab Thể dục trong mục Phong độ. Mọi bảng tự lọc theo user đang đăng nhập.
/// Thao tác ghi nào cũng trả về toàn bộ dữ liệu, vì lịch, buổi tới và chuỗi phụ thuộc lẫn nhau.
/// </summary>
public static class WorkoutEndpoints
{
    public static RouteGroupBuilder MapWorkoutEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/workouts");

        group.MapGet("/", async (AppDbContext db) => Results.Ok(await LoadAsync(db)));
        group.MapPut("/plan", SavePlan);
        group.MapPut("/plan/pause", PausePlan);
        group.MapPut("/skips/today", SkipToday);
        group.MapDelete("/skips/today", UnskipToday);
        group.MapPut("/sessions/{date}", SaveSession);
        group.MapDelete("/sessions/{date}", DeleteSession);

        return group;
    }


    private static async Task<IResult> SavePlan(SaveWorkoutPlanRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = WorkoutRules.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var today = await HabitEndpoints.FindLocalTodayAsync(db, currentUser);
        var plan = await db.WorkoutPlans.SingleOrDefaultAsync();

        if (plan is null)
        {
            plan = new WorkoutPlan { UserId = currentUser.UserId };
            db.WorkoutPlans.Add(plan);
        }

        if (plan.ReminderMinutes != request.ReminderMinutes)
        {
            plan.ReminderMinutes = request.ReminderMinutes;
            plan.LastReminderDate = null;
            plan.LastFollowUpDate = null;
        }

        var weekdays = (request.Weekdays ?? []).Distinct().Order().ToList();
        var usesWeekdays = weekdays.Count > 0;

        UsePhase(plan, new WorkoutPhase
        {
            From = today,
            Weekdays = weekdays,
            TrainDays = usesWeekdays ? 0 : request.TrainDays,
            RestDays = usesWeekdays ? 0 : request.RestDays,
            CycleStart = usesWeekdays ? today : request.CycleStart,
        });


        // Buổi còn trong danh sách thì sửa, không còn thì xóa, chưa có id thì thêm
        var existing = await db.Workouts.ToDictionaryAsync(workout => workout.Id);
        var keptIds = new HashSet<Guid>();

        foreach (var (item, index) in request.Workouts!.Select((item, index) => (item, index)))
        {
            if (item.Id is null || !existing.TryGetValue(item.Id.Value, out var workout))
            {
                workout = new Workout { UserId = currentUser.UserId };
                db.Workouts.Add(workout);
            }

            keptIds.Add(workout.Id);
            workout.Name = item.Name!.Trim();
            workout.SortOrder = index;
            workout.Exercises = (item.Exercises ?? [])
                .Select(exercise => new WorkoutExercise { Name = exercise.Name.Trim(), Sets = exercise.Sets, Reps = exercise.Reps.Trim() })
                .ToList();
        }

        db.Workouts.RemoveRange(existing.Values.Where(workout => !keptIds.Contains(workout.Id)));
        await db.SaveChangesAsync();

        return Results.Ok(await LoadAsync(db));
    }


    private static async Task<IResult> PausePlan(PauseHabitRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var today = await HabitEndpoints.FindLocalTodayAsync(db, currentUser);

        return await ChangePlanAsync(db, plan =>
        {
            var openPause = plan.Pauses.FirstOrDefault(pause => pause.ResumedOn is null);

            if (request.IsPaused && openPause is null)
            {
                plan.Pauses.Add(new HabitPause { From = today });
            }
            else if (!request.IsPaused && openPause is not null)
            {
                openPause.ResumedOn = today;

                // Tập lại thì bắt đầu từ ngày tập thứ nhất của chu kỳ
                var current = plan.Phases[^1];
                UsePhase(plan, CopyPhase(current, from: today, cycleStart: today));
            }
        });
    }


    /// <summary>
    /// Hôm nay phải tập mà xin nghỉ. Theo chu kỳ thì cả lịch lùi một ngày, buổi hôm nay thành buổi ngày mai;
    /// tập theo thứ thì lịch giữ nguyên.
    /// </summary>
    private static async Task<IResult> SkipToday(AppDbContext db, ICurrentUser currentUser)
    {
        var today = await HabitEndpoints.FindLocalTodayAsync(db, currentUser);

        return await ChangePlanAsync(db, plan =>
        {
            if (plan.SkippedDates.Contains(today)) return;

            plan.SkippedDates.Add(today);

            var current = plan.Phases.LastOrDefault(phase => phase.From <= today);

            if (current is { Weekdays.Count: 0 })
            {
                var shifted = CopyPhase(current, from: today.AddDays(1), cycleStart: current.CycleStart.AddDays(1));
                shifted.IsShift = true;
                plan.Phases.Add(shifted);
            }
        });
    }


    private static async Task<IResult> UnskipToday(AppDbContext db, ICurrentUser currentUser)
    {
        var today = await HabitEndpoints.FindLocalTodayAsync(db, currentUser);

        return await ChangePlanAsync(db, plan => UndoSkip(plan, today));
    }


    private static async Task<IResult> SaveSession(DateOnly date, SaveWorkoutSessionRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = WorkoutRules.Validate(request);
        var today = await HabitEndpoints.FindLocalTodayAsync(db, currentUser);

        if (date > today.AddDays(1))
        {
            errors["date"] = ["Chưa tới ngày này."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var session = await db.WorkoutSessions.SingleOrDefaultAsync(s => s.Date == date);

        if (session is null)
        {
            session = new WorkoutSession { UserId = currentUser.UserId, Date = date };
            db.WorkoutSessions.Add(session);
        }

        session.WorkoutId = request.WorkoutId;
        session.WorkoutName = request.WorkoutName!.Trim();
        session.Note = request.Note?.Trim() ?? "";
        session.Exercises = (request.Exercises ?? [])
            .Select(exercise => new SessionExercise
            {
                Name = exercise.Name.Trim(),
                Sets = exercise.Sets
                    .Select(set => new SessionSet { Weight = set.Weight is { } weight ? decimal.Round(weight, 2) : null, Reps = set.Reps })
                    .ToList(),
            })
            .ToList();

        // Đã xin nghỉ rồi lại tập: coi như chưa xin
        if (await db.WorkoutPlans.SingleOrDefaultAsync() is { } plan && date == today)
        {
            UndoSkip(plan, today);
        }

        await db.SaveChangesAsync();

        return Results.Ok(await LoadAsync(db));
    }


    private static async Task<IResult> DeleteSession(DateOnly date, AppDbContext db)
    {
        var session = await db.WorkoutSessions.SingleOrDefaultAsync(s => s.Date == date);

        if (session is null)
        {
            return Results.NotFound();
        }

        db.WorkoutSessions.Remove(session);
        await db.SaveChangesAsync();

        return Results.Ok(await LoadAsync(db));
    }


    // ---------- Hàm dùng chung ----------

    private static async Task<WorkoutDataResponse> LoadAsync(AppDbContext db)
    {
        var plan = await db.WorkoutPlans.AsNoTracking().SingleOrDefaultAsync();
        var workouts = await db.Workouts.AsNoTracking().OrderBy(w => w.SortOrder).ToListAsync();
        var sessions = await db.WorkoutSessions.AsNoTracking().OrderBy(s => s.Date).ToListAsync();

        return new WorkoutDataResponse(
            plan is null ? null : new WorkoutPlanResponse(plan.Phases, plan.SkippedDates, plan.Pauses, plan.ReminderMinutes),
            workouts.Select(w => new WorkoutResponse(w.Id, w.Name, w.Exercises)).ToList(),
            sessions.Select(s => new WorkoutSessionResponse(s.Date, s.WorkoutId, s.WorkoutName, s.Note, s.Exercises)).ToList());
    }


    private static async Task<IResult> ChangePlanAsync(AppDbContext db, Action<WorkoutPlan> change)
    {
        var plan = await db.WorkoutPlans.SingleOrDefaultAsync();

        if (plan is null)
        {
            return Results.NotFound();
        }

        change(plan);
        await db.SaveChangesAsync();

        return Results.Ok(await LoadAsync(db));
    }


    /// <summary>Áp dụng lịch mới từ ngày phase.From. Giống hệt lịch đang dùng thì không làm gì.</summary>
    private static void UsePhase(WorkoutPlan plan, WorkoutPhase phase)
    {
        var current = plan.Phases.LastOrDefault();

        if (current is not null && current.From <= phase.From && IsSameSchedule(current, phase)) return;

        plan.Phases.RemoveAll(item => item.From >= phase.From);
        plan.Phases.Add(phase);
    }


    private static bool IsSameSchedule(WorkoutPhase first, WorkoutPhase second)
    {
        if (!first.Weekdays.SequenceEqual(second.Weekdays)) return false;
        if (first.Weekdays.Count > 0) return true;

        return first.TrainDays == second.TrainDays
            && first.RestDays == second.RestDays
            && (first.CycleStart.DayNumber - second.CycleStart.DayNumber) % (first.TrainDays + first.RestDays) == 0;
    }


    private static WorkoutPhase CopyPhase(WorkoutPhase source, DateOnly from, DateOnly cycleStart) => new()
    {
        From = from,
        Weekdays = [.. source.Weekdays],
        TrainDays = source.TrainDays,
        RestDays = source.RestDays,
        CycleStart = cycleStart,
    };


    private static void UndoSkip(WorkoutPlan plan, DateOnly today)
    {
        if (plan.SkippedDates.Remove(today))
        {
            plan.Phases.RemoveAll(phase => phase.IsShift && phase.From == today.AddDays(1));
        }
    }
}
