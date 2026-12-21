using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Ronaldo.Api.Auth;

namespace Ronaldo.Api.Tests;

/// <summary>
/// Đăng nhập giả cho test: đọc id người dùng từ header "X-Test-User-Id"
/// thay vì phải đi qua Google thật.
/// </summary>
public class TestAuthHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory loggerFactory,
    UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, loggerFactory, encoder)
{
    public const string schemeName = "Test";

    public const string userIdHeader = "X-Test-User-Id";


    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(userIdHeader, out var userId))
        {
            return Task.FromResult(AuthenticateResult.NoResult());
        }

        var claims = new[]
        {
            new Claim(AppClaimTypes.UserId, userId.ToString()),
            new Claim(ClaimTypes.Name, "Test user"),
        };

        var identity = new ClaimsIdentity(claims, schemeName);
        var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), schemeName);

        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
