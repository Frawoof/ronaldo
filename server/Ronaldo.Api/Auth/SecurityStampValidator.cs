using System.Globalization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Auth;

/// <summary>
/// Định kỳ so security stamp trong cookie với database.
/// Khác nhau nghĩa là user đã bấm "Đăng xuất khỏi mọi thiết bị" → cookie bị từ chối.
/// </summary>
public static class SecurityStampValidator
{
    private const string lastCheckedKey = "stampCheckedAt";

    private static readonly TimeSpan checkInterval = TimeSpan.FromMinutes(5);


    public static async Task OnValidatePrincipal(CookieValidatePrincipalContext context)
    {
        var now = DateTimeOffset.UtcNow;

        // Chưa tới lúc kiểm tra lại thì bỏ qua, đỡ phải gọi database mỗi request
        if (context.Properties.Items.TryGetValue(lastCheckedKey, out var rawLastChecked)
            && DateTimeOffset.TryParse(rawLastChecked, CultureInfo.InvariantCulture, out var lastChecked)
            && now - lastChecked < checkInterval)
        {
            return;
        }


        var principal = context.Principal!;
        var rawUserId = principal.FindFirst(AppClaimTypes.UserId)?.Value;
        var cookieStamp = principal.FindFirst(AppClaimTypes.SecurityStamp)?.Value;

        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();

        var isValid = Guid.TryParse(rawUserId, out var userId)
            && await db.Users.AnyAsync(u => u.Id == userId && u.SecurityStamp == cookieStamp);

        if (!isValid)
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return;
        }


        // Ghi lại thời điểm vừa kiểm tra và cấp lại cookie
        context.Properties.Items[lastCheckedKey] = now.ToString("O", CultureInfo.InvariantCulture);
        context.ShouldRenew = true;
    }
}
