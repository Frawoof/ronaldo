using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API đồng hồ đếm (số km của xe...) cho các việc theo số trong mục Phong độ. db.Meters tự lọc theo user.
/// </summary>
public static class MeterEndpoints
{
    private const int maxMetersPerUser = 20;


    public static RouteGroupBuilder MapMeterEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/meters");

        group.MapGet("/", GetMeters);
        group.MapPost("/", CreateMeter);
        group.MapPut("/{id:guid}", UpdateMeter);
        group.MapPut("/{id:guid}/readings/{date}", SaveReading);
        group.MapDelete("/{id:guid}/readings/{date}", DeleteReading);
        group.MapDelete("/{id:guid}", DeleteMeter);

        return group;
    }


    private static async Task<IResult> GetMeters(AppDbContext db)
    {
        var meters = await db.Meters.OrderBy(m => m.CreatedAt).ToListAsync();

        return Results.Ok(meters.Select(MeterResponse.FromEntity));
    }


    private static async Task<IResult> CreateMeter(CreateMeterRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = MeterRules.Validate(request.Name, request.Unit, request.Value);

        if (errors.Count == 0 && await db.Meters.CountAsync() >= maxMetersPerUser)
        {
            errors["name"] = [$"Tối đa {maxMetersPerUser} đồng hồ."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var meter = new Meter
        {
            UserId = currentUser.UserId,
            Name = request.Name!.Trim(),
            Unit = request.Unit!.Trim(),
            Readings = [new MeterReading { Date = request.Date, Value = request.Value }],
        };

        db.Meters.Add(meter);
        await db.SaveChangesAsync();

        return Results.Created($"/api/meters/{meter.Id}", MeterResponse.FromEntity(meter));
    }


    private static async Task<IResult> UpdateMeter(Guid id, SaveMeterRequest request, AppDbContext db)
    {
        var errors = MeterRules.Validate(request.Name, request.Unit);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        return await ChangeMeterAsync(db, id, meter =>
        {
            meter.Name = request.Name!.Trim();
            meter.Unit = request.Unit!.Trim();

            return null;
        });
    }


    private static async Task<IResult> SaveReading(Guid id, DateOnly date, MeterValueRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        if (request.Value is < 0 or > MeterRules.maxValue || date > (await HabitEndpoints.FindLocalTodayAsync(db, currentUser)).AddDays(1))
        {
            return ValueProblem("Số hoặc ngày không hợp lệ.");
        }

        return await ChangeMeterAsync(db, id, meter => MeterCalculator.SetReading(meter, date, request.Value));
    }


    /// <summary>Gõ nhầm thì xóa số đó đi; phải còn lại ít nhất một số.</summary>
    private static async Task<IResult> DeleteReading(Guid id, DateOnly date, AppDbContext db)
    {
        return await ChangeMeterAsync(db, id, meter =>
        {
            if (meter.Readings.All(reading => reading.Date == date))
            {
                return "Phải giữ lại ít nhất một số.";
            }

            meter.Readings.RemoveAll(reading => reading.Date == date);

            return null;
        });
    }


    /// <summary>Xóa đồng hồ kèm mọi việc dùng nó.</summary>
    private static async Task<IResult> DeleteMeter(Guid id, AppDbContext db)
    {
        var meter = await db.Meters.SingleOrDefaultAsync(m => m.Id == id);

        if (meter is null)
        {
            return Results.NotFound();
        }

        db.Meters.Remove(meter);
        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    // ---------- Hàm dùng chung ----------

    /// <param name="change">Trả về lời báo lỗi, hoặc null nếu được.</param>
    private static async Task<IResult> ChangeMeterAsync(AppDbContext db, Guid id, Func<Meter, string?> change)
    {
        var meter = await db.Meters.SingleOrDefaultAsync(m => m.Id == id);

        if (meter is null)
        {
            return Results.NotFound();
        }

        if (change(meter) is { } problem)
        {
            return ValueProblem(problem);
        }

        await db.SaveChangesAsync();

        return Results.Ok(MeterResponse.FromEntity(meter));
    }


    public static IResult ValueProblem(string message)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["value"] = [message] });
    }
}
