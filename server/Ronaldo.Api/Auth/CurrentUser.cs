using System.Security.Claims;

namespace Ronaldo.Api.Auth;

/// <summary>
/// Đọc id người dùng từ cookie đăng nhập của request hiện tại.
/// </summary>
public class CurrentUser(IHttpContextAccessor httpContextAccessor) : ICurrentUser
{
    public Guid UserId
    {
        get
        {
            var principal = httpContextAccessor.HttpContext?.User;
            var rawUserId = principal?.FindFirstValue(AppClaimTypes.UserId);

            return Guid.TryParse(rawUserId, out var userId) ? userId : Guid.Empty;
        }
    }

    public bool IsSignedIn => UserId != Guid.Empty;
}
