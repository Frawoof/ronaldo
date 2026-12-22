using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Endpoints;

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        // Mở trang đăng nhập Google; xong thì quay về trang chủ
        app.MapGet("/login", () => Results.Challenge(
                new AuthenticationProperties
                {
                    RedirectUri = "/",

                    // Giữ đăng nhập sau khi đóng app. Thiếu dòng này thì cookie không có hạn,
                    // trình duyệt xóa ngay khi đóng app (thời hạn 30 ngày đặt ở AuthSetup)
                    IsPersistent = true,
                },
                [GoogleDefaults.AuthenticationScheme]))
            .AllowAnonymous();

        // Ép kiểu Delegate để ASP.NET ghi kết quả trả về (hàm chỉ nhận HttpContext dễ bị hiểu là RequestDelegate thô)
        app.MapPost("/api/auth/logout", (Delegate)Logout);
        app.MapPost("/api/auth/logout-everywhere", LogoutEverywhere);
        app.MapGet("/api/auth/me", GetCurrentUser);
    }


    private static async Task<IResult> Logout(HttpContext httpContext)
    {
        await httpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

        return Results.NoContent();
    }


    /// <summary>
    /// Đổi security stamp → cookie trên mọi thiết bị khác hết hiệu lực trong tối đa 5 phút.
    /// </summary>
    private static async Task<IResult> LogoutEverywhere(
        HttpContext httpContext,
        AppDbContext db,
        ICurrentUser currentUser)
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == currentUser.UserId);

        if (user is not null)
        {
            user.SecurityStamp = Guid.NewGuid().ToString("N");
            await db.SaveChangesAsync();
        }

        await httpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

        return Results.NoContent();
    }


    private static IResult GetCurrentUser(ClaimsPrincipal user)
    {
        return Results.Ok(new
        {
            name = user.FindFirstValue(ClaimTypes.Name),
            email = user.FindFirstValue(ClaimTypes.Email),
            avatarUrl = user.FindFirstValue("urn:google:picture"),
        });
    }
}
