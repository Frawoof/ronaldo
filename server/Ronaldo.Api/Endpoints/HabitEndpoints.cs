using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API mục Phong độ: các việc lặp mãi và những ngày đã tick. db.Habits tự lọc theo user đang đăng nhập.
/// </summary>
public static class HabitEndpoints
{
    private const int maxHabitsPerUser = 50;

    /// <summary>Quên tick thì được tick bù chừng này ngày.</summary>
    private const int editableDays = 7;


    public static RouteGroupBuilder MapHabitEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/habits");

        group.MapGet("/", GetHabits);
        group.MapPost("/", CreateHabit);
        group.MapPut("/{id:guid}", UpdateHabit);
        group.MapPut("/{id:guid}/pause", PauseHabit);
        group.MapPut("/{id:guid}/checks/{date}", CheckDay);
        group.MapDelete("/{id:guid}/checks/{date}", UncheckDay);
        group.MapDelete("/{id:guid}", DeleteHabit);

        return group;
    }


    private static async Task<IResult> GetHabits(AppDbContext db)
    {
        var habits = await db.Habits.OrderBy(h => h.CreatedAt).ToListAsync();

        return Results.Ok(habits.Select(HabitResponse.FromEntity));
    }


    private static async Task<IResult> CreateHabit(SaveHabitRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = SaveHabitRequestValidator.Validate(request);

        if (errors.Count == 0 && await db.Habits.CountAsync() >= maxHabitsPerUser)
        {
            errors["name"] = [$"Tối đa {maxHabitsPerUser} việc."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var habit = new Habit { UserId = currentUser.UserId };
        ApplyRequest(habit, request);

        db.Habits.Add(habit);
        await db.SaveChangesAsync();

        return Results.Created($"/api/habits/{habit.Id}", HabitResponse.FromEntity(habit));
    }


    private static async Task<IResult> UpdateHabit(Guid id, SaveHabitRequest request, AppDbContext db)
    {
        var errors = SaveHabitRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        return await ChangeHabitAsync(db, id, habit =>
        {
            // Đổi giờ nhắc thì hôm nay được nhắc lại theo giờ mới
            if (habit.ReminderMinutes != request.ReminderMinutes)
            {
                habit.LastReminderDate = null;
                habit.LastFollowUpDate = null;
            }

            ApplyRequest(habit, request);
        });
    }


    private static async Task<IResult> PauseHabit(Guid id, PauseHabitRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var today = await FindLocalTodayAsync(db, currentUser);

        return await ChangeHabitAsync(db, id, habit =>
        {
            var openPause = habit.Pauses.FirstOrDefault(pause => pause.ResumedOn is null);

            if (request.IsPaused && openPause is null)
            {
                habit.Pauses.Add(new HabitPause { From = today });
            }
            else if (!request.IsPaused && openPause is not null)
            {
                openPause.ResumedOn = today;
            }
        });
    }


    /// <summary>Tick hai lần vẫn chỉ là một: bấm trên thông báo và trong app cùng lúc cũng không sao.</summary>
    private static async Task<IResult> CheckDay(Guid id, DateOnly date, AppDbContext db, ICurrentUser currentUser)
    {
        if (!await IsEditableAsync(date, db, currentUser))
        {
            return DateProblem();
        }

        return await ChangeHabitAsync(db, id, habit =>
        {
            if (habit.Checks.All(check => check.Date != date))
            {
                habit.Checks.Add(new HabitCheck { HabitId = habit.Id, Date = date });
            }
        });
    }


    private static async Task<IResult> UncheckDay(Guid id, DateOnly date, AppDbContext db, ICurrentUser currentUser)
    {
        if (!await IsEditableAsync(date, db, currentUser))
        {
            return DateProblem();
        }

        return await ChangeHabitAsync(db, id, habit => habit.Checks.RemoveAll(check => check.Date == date));
    }


    private static async Task<IResult> DeleteHabit(Guid id, AppDbContext db)
    {
        var habit = await db.Habits.SingleOrDefaultAsync(h => h.Id == id);

        if (habit is null)
        {
            return Results.NotFound();
        }

        db.Habits.Remove(habit);
        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    // ---------- Hàm dùng chung ----------

    private static async Task<IResult> ChangeHabitAsync(AppDbContext db, Guid id, Action<Habit> change)
    {
        var habit = await db.Habits.SingleOrDefaultAsync(h => h.Id == id);

        if (habit is null)
        {
            return Results.NotFound();
        }

        change(habit);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Hai thiết bị tick / bỏ tick cùng một ngày cùng lúc: lấy kết quả đang có trong database
            db.ChangeTracker.Clear();
            habit = await db.Habits.SingleOrDefaultAsync(h => h.Id == id);
        }

        return habit is null ? Results.NotFound() : Results.Ok(HabitResponse.FromEntity(habit));
    }


    private static void ApplyRequest(Habit habit, SaveHabitRequest request)
    {
        var usesWeekdays = request.Schedule == HabitSchedule.Weekdays;

        habit.Name = request.Name!.Trim();
        habit.Icon = request.Icon?.Trim() ?? "";
        habit.Color = request.Color!.ToLowerInvariant();
        habit.Schedule = request.Schedule;
        habit.Weekdays = usesWeekdays ? request.Weekdays!.Distinct().Order().ToList() : [];
        habit.IntervalDays = usesWeekdays ? 0 : request.IntervalDays;
        habit.StartDate = request.StartDate;
        habit.ReminderMinutes = request.ReminderMinutes;
    }


    private static async Task<DateOnly> FindLocalTodayAsync(AppDbContext db, ICurrentUser currentUser)
    {
        var timeZoneId = await db.Users.Where(u => u.Id == currentUser.UserId).Select(u => u.TimeZoneId).SingleAsync();
        var timeZone = ReminderService.FindTimeZone(timeZoneId);

        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, timeZone));
    }


    /// <summary>Cho lệch một ngày, phòng khi điện thoại đang ở múi giờ khác với cài đặt.</summary>
    private static async Task<bool> IsEditableAsync(DateOnly date, AppDbContext db, ICurrentUser currentUser)
    {
        var today = await FindLocalTodayAsync(db, currentUser);

        return date <= today.AddDays(1) && date >= today.AddDays(-editableDays);
    }


    private static IResult DateProblem()
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["date"] = [$"Chỉ tick được trong {editableDays} ngày gần đây."],
        });
    }
}
