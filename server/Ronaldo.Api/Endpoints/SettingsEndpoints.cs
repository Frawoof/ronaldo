using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// Cài đặt của người dùng: múi giờ và tóm tắt buổi sáng.
/// </summary>
public static class SettingsEndpoints
{
    public static RouteGroupBuilder MapSettingsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/settings");

        group.MapGet("/", GetSettings);
        group.MapPut("/", SaveSettings);

        return group;
    }


    private static async Task<IResult> GetSettings(AppDbContext db, ICurrentUser currentUser)
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == currentUser.UserId);

        if (user is null)
        {
            return Results.NotFound();
        }

        return Results.Ok(new SettingsResponse(user.TimeZoneId, user.DailyDigestEnabled, user.DailyDigestHour, user.DailyDigestMinute));
    }


    private static async Task<IResult> SaveSettings(SaveSettingsRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = SaveSettingsRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == currentUser.UserId);

        if (user is null)
        {
            return Results.NotFound();
        }

        user.TimeZoneId = request.TimeZoneId;
        user.DailyDigestEnabled = request.DailyDigestEnabled;
        user.DailyDigestHour = request.DailyDigestHour;
        user.DailyDigestMinute = request.DailyDigestMinute;

        await db.SaveChangesAsync();

        return Results.Ok(new SettingsResponse(user.TimeZoneId, user.DailyDigestEnabled, user.DailyDigestHour, user.DailyDigestMinute));
    }
}
