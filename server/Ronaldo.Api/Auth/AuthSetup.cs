using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;

namespace Ronaldo.Api.Auth;

/// <summary>
/// Đăng ký đăng nhập Google + cookie, và quy tắc "mọi endpoint phải đăng nhập".
/// </summary>
public static class AuthSetup
{
    public static IServiceCollection AddAppAuthentication(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();

        // Chạy trên localhost bằng http thì không ép cookie Secure
        var cookieSecurePolicy = environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;


        services
            // Mặc định dùng cookie: gọi API khi chưa đăng nhập → 401.
            // Chỉ endpoint /login mới chủ động chuyển sang Google (xem AuthEndpoints).
            .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options =>
            {
                options.Cookie.Name = "ronaldo.session";
                options.Cookie.HttpOnly = true;
                options.Cookie.SecurePolicy = cookieSecurePolicy;
                options.Cookie.SameSite = SameSiteMode.Lax;

                options.ExpireTimeSpan = TimeSpan.FromDays(30);
                options.SlidingExpiration = true;

                // Gọi API khi chưa đăng nhập → trả 401 cho React tự xử lý, không redirect
                options.Events.OnRedirectToLogin = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };

                options.Events.OnRedirectToAccessDenied = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                };

                options.Events.OnValidatePrincipal = SecurityStampValidator.OnValidatePrincipal;
            })
            .AddGoogle(options =>
            {
                options.ClientId = configuration["Google:ClientId"]
                    ?? throw new InvalidOperationException("Thiếu cấu hình Google:ClientId");

                options.ClientSecret = configuration["Google:ClientSecret"]
                    ?? throw new InvalidOperationException("Thiếu cấu hình Google:ClientSecret");

                options.CorrelationCookie.SecurePolicy = cookieSecurePolicy;

                // Mặc định cookie này là SameSite=None, Chrome sẽ từ chối khi chạy http://localhost
                // → lỗi "Correlation failed". Google quay về bằng GET thường nên Lax là đủ.
                options.CorrelationCookie.SameSite = SameSiteMode.Lax;

                // Mặc định Google handler đã xin openid, email, profile — không xin thêm.
                // Chỉ lấy thêm ảnh đại diện từ dữ liệu profile có sẵn.
                options.ClaimActions.MapJsonKey("urn:google:picture", "picture");

                options.Events.OnCreatingTicket = GoogleSignInHandler.OnCreatingTicket;
            });


        // Mặc định mọi endpoint đều phải đăng nhập.
        // Endpoint nào công khai thì phải ghi rõ .AllowAnonymous().
        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder()
                .RequireAuthenticatedUser()
                .Build());

        return services;
    }
}
