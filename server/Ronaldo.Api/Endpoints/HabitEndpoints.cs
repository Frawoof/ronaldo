using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services;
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
        group.MapPut("/{id:guid}/meter-checks/{date}", CheckAtValue);
        group.MapDelete("/{id:guid}/meter-checks/{date}", DeleteMeterCheck);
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
        var errors = await ValidateAsync(request, db);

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
        await AddStartReadingAsync(habit, db);

        db.Habits.Add(habit);
        await db.SaveChangesAsync();

        return Results.Created($"/api/habits/{habit.Id}", HabitResponse.FromEntity(habit));
    }


    private static async Task<IResult> UpdateHabit(Guid id, SaveHabitRequest request, AppDbContext db)
    {
        var errors = await ValidateAsync(request, db);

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
            // Việc theo số phải kèm số, dùng meter-checks
            if (habit.Schedule != HabitSchedule.Meter && habit.Checks.All(check => check.Date != date))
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


    /// <summary>
    /// Làm xong một việc theo số: ghi lại số lúc làm, đồng thời cập nhật luôn đồng hồ.
    /// Ngày nào cũng được, vì lần thay dầu có thể đã từ tháng trước.
    /// </summary>
    private static async Task<IResult> CheckAtValue(
        Guid id, DateOnly date, MeterValueRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var habit = await db.Habits.SingleOrDefaultAsync(h => h.Id == id && h.Schedule == HabitSchedule.Meter);
        var meter = habit is null ? null : await db.Meters.SingleOrDefaultAsync(m => m.Id == habit.MeterId);

        if (habit is null || meter is null)
        {
            return Results.NotFound();
        }

        if (request.Value is < 0 or > MeterRules.maxValue || date > (await FindLocalTodayAsync(db, currentUser)).AddDays(1))
        {
            return MeterEndpoints.ValueProblem("Số hoặc ngày không hợp lệ.");
        }

        if (MeterCalculator.SetReading(meter, date, request.Value) is { } problem)
        {
            return MeterEndpoints.ValueProblem(problem);
        }

        return await ChangeHabitAsync(db, id, changed =>
        {
            var check = changed.Checks.FirstOrDefault(item => item.Date == date);

            if (check is null)
            {
                check = new HabitCheck { HabitId = changed.Id, Date = date };
                changed.Checks.Add(check);
            }

            check.Value = request.Value;

            // Làm rồi thì lần tới hạn sau được nhắc ngay, không phải chờ cho đủ khoảng cách
            changed.LastReminderDate = null;
        });
    }


    private static Task<IResult> DeleteMeterCheck(Guid id, DateOnly date, AppDbContext db)
    {
        return ChangeHabitAsync(db, id, habit =>
        {
            if (habit.Schedule == HabitSchedule.Meter) habit.Checks.RemoveAll(check => check.Date == date);
        });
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
        var usesMeter = request.Schedule == HabitSchedule.Meter;
        var usesWeekdays = request.Schedule == HabitSchedule.Weekdays;

        habit.Name = request.Name!.Trim();
        habit.Icon = request.Icon?.Trim() ?? "";
        habit.Color = request.Color!.ToLowerInvariant();
        habit.Schedule = request.Schedule;
        habit.Weekdays = usesWeekdays ? request.Weekdays!.Distinct().Order().ToList() : [];
        habit.IntervalDays = request.Schedule == HabitSchedule.Interval ? request.IntervalDays : 0;
        habit.MeterId = usesMeter ? request.MeterId : null;
        habit.EveryAmount = usesMeter ? request.EveryAmount : 0;
        habit.EveryMonths = usesMeter ? request.EveryMonths : null;
        habit.StartValue = usesMeter ? request.StartValue : 0;
        habit.StartDate = request.StartDate;
        habit.ReminderMinutes = request.ReminderMinutes;
    }


    private static async Task<Dictionary<string, string[]>> ValidateAsync(SaveHabitRequest request, AppDbContext db)
    {
        var errors = SaveHabitRequestValidator.Validate(request);

        // db.Meters đã lọc theo user → đồng hồ của người khác coi như không tồn tại
        if (request.Schedule == HabitSchedule.Meter && !await db.Meters.AnyAsync(m => m.Id == request.MeterId))
        {
            errors["meterId"] = ["Chọn đồng hồ cho việc này."];
        }

        return errors;
    }


    /// <summary>Lần làm trước khi dùng app cũng là một số trên đồng hồ: có thêm nó thì đoán được tốc độ đi ngay.</summary>
    private static async Task AddStartReadingAsync(Habit habit, AppDbContext db)
    {
        var meter = habit.MeterId is null ? null : await db.Meters.SingleAsync(m => m.Id == habit.MeterId);

        if (meter is not null && meter.Readings.All(reading => reading.Date != habit.StartDate))
        {
            // Số không khớp với các số đã ghi thì thôi, không bắt buộc
            MeterCalculator.SetReading(meter, habit.StartDate, habit.StartValue);
        }
    }


    public static async Task<DateOnly> FindLocalTodayAsync(AppDbContext db, ICurrentUser currentUser)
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
