using System.Net;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Tests;

/// <summary>
/// Đóng app rồi mở lại vẫn phải còn đăng nhập.
/// Cookie không có hạn (expires) thì trình duyệt xóa ngay khi đóng app.
/// </summary>
public class LoginSessionTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private const string sessionCookieName = "ronaldo.session";


    [Fact]
    public async Task SessionCookieSurvivesClosingTheApp()
    {
        // Dùng cookie thật thay cho đăng nhập giả của các test khác
        using var cookieFactory = factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
                services.Configure<AuthenticationOptions>(options =>
                    options.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme)));

        var client = cookieFactory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = false,
        });


        // Bấm đăng nhập: thông tin phiên được gói trong tham số "state" gửi sang Google
        var loginResponse = await client.GetAsync("/login");
        Assert.Equal(HttpStatusCode.Redirect, loginResponse.StatusCode);

        var state = QueryHelpers.ParseQuery(loginResponse.Headers.Location!.Query)["state"].ToString();


        // Google quay về: app tạo cookie từ đúng thông tin phiên đó
        var issuedCookie = await SignInAsync(cookieFactory.Services, state);
        AssertLastsAboutThirtyDays(issuedCookie);


        // Mở lại app: vẫn đăng nhập, và cookie được gia hạn chứ không bị đổi thành cookie tạm
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        request.Headers.Add("Cookie", $"{issuedCookie.Name}={issuedCookie.Value}");

        var meResponse = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, meResponse.StatusCode);

        AssertLastsAboutThirtyDays(FindSessionCookie(meResponse.Headers.GetValues("Set-Cookie")));
    }


    private static async Task<SetCookieHeaderValue> SignInAsync(IServiceProvider services, string state)
    {
        using var scope = services.CreateScope();

        var user = new AppUser
        {
            GoogleSubject = Guid.NewGuid().ToString(),
            Email = $"{Guid.NewGuid():N}@example.com",
            DisplayName = "Test user",
        };

        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Users.Add(user);
        await db.SaveChangesAsync();


        var googleOptions = scope.ServiceProvider
            .GetRequiredService<IOptionsMonitor<GoogleOptions>>()
            .Get(GoogleDefaults.AuthenticationScheme);

        var properties = googleOptions.StateDataFormat.Unprotect(state);
        Assert.NotNull(properties);

        var identity = new ClaimsIdentity(
            [
                new Claim(AppClaimTypes.UserId, user.Id.ToString()),
                new Claim(AppClaimTypes.SecurityStamp, user.SecurityStamp),
            ],
            GoogleDefaults.AuthenticationScheme);

        var httpContext = new DefaultHttpContext { RequestServices = scope.ServiceProvider };

        await httpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            properties);

        return FindSessionCookie(httpContext.Response.Headers.SetCookie!);
    }


    private static SetCookieHeaderValue FindSessionCookie(IEnumerable<string?> setCookieHeaders)
    {
        var cookies = SetCookieHeaderValue.ParseList(setCookieHeaders.OfType<string>().ToList());

        return Assert.Single(cookies, cookie => cookie.Name == sessionCookieName);
    }


    private static void AssertLastsAboutThirtyDays(SetCookieHeaderValue cookie)
    {
        Assert.NotNull(cookie.Expires);
        Assert.InRange(cookie.Expires.Value, DateTimeOffset.UtcNow.AddDays(29), DateTimeOffset.UtcNow.AddDays(31));
    }
}
