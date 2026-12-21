namespace Ronaldo.Api.Auth;

/// <summary>
/// Tên các claim riêng của app, lưu trong cookie đăng nhập.
/// </summary>
public static class AppClaimTypes
{
    public const string UserId = "ronaldo:user_id";

    public const string SecurityStamp = "ronaldo:security_stamp";
}
