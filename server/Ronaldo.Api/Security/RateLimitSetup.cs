using System.Threading.RateLimiting;
using Ronaldo.Api.Auth;

namespace Ronaldo.Api.Security;

/// <summary>
/// Giới hạn mỗi người dùng (hoặc mỗi IP nếu chưa đăng nhập) 100 request/phút.
/// </summary>
public static class RateLimitSetup
{
    private const int requestsPerMinute = 100;


    public static IServiceCollection AddAppRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
            {
                var userId = httpContext.User.FindFirst(AppClaimTypes.UserId)?.Value;
                var partitionKey = userId ?? httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

                return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = requestsPerMinute,
                    Window = TimeSpan.FromMinutes(1),
                });
            });
        });

        return services;
    }
}
