using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.OAuth;
using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Auth;

/// <summary>
/// Chạy ngay sau khi Google xác nhận đăng nhập thành công:
/// tạo user nếu là lần đầu, rồi gắn id của app vào cookie.
/// </summary>
public static class GoogleSignInHandler
{
    public static async Task OnCreatingTicket(OAuthCreatingTicketContext context)
    {
        var identity = context.Identity!;

        var googleSubject = identity.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        var email = identity.FindFirst(ClaimTypes.Email)?.Value ?? "";
        var displayName = identity.FindFirst(ClaimTypes.Name)?.Value ?? email;

        if (string.IsNullOrEmpty(googleSubject))
        {
            context.Fail("Google không trả về mã tài khoản.");
            return;
        }


        // Tìm user theo mã Google; lần đầu đăng nhập thì tạo mới
        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();

        var user = await db.Users.SingleOrDefaultAsync(u => u.GoogleSubject == googleSubject);

        if (user is null)
        {
            user = new AppUser
            {
                GoogleSubject = googleSubject,
                Email = email,
                DisplayName = displayName,
            };

            db.Users.Add(user);
        }
        else
        {
            // Cập nhật nếu người dùng đổi tên/email bên Google
            user.Email = email;
            user.DisplayName = displayName;
        }

        await db.SaveChangesAsync();


        // Gắn id và security stamp của app vào cookie
        identity.AddClaim(new Claim(AppClaimTypes.UserId, user.Id.ToString()));
        identity.AddClaim(new Claim(AppClaimTypes.SecurityStamp, user.SecurityStamp));
    }
}
