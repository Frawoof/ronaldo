using System.Net.Http.Headers;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Tests;

/// <summary>
/// Chạy app thật trong bộ nhớ, nối vào một database PostgreSQL riêng cho mỗi lần chạy test
/// (tạo mới lúc bắt đầu, xóa lúc kết thúc).
///
/// Đặt biến môi trường RONALDO_TEST_DB để trỏ tới Postgres của bạn, ví dụ:
/// Host=localhost;Username=postgres;Password=devpass
/// </summary>
public class RonaldoApiFactory : WebApplicationFactory<Program>
{
    private readonly string connectionString;

    public FakePushSender PushSender { get; } = new();


    public RonaldoApiFactory()
    {
        var serverConnection = Environment.GetEnvironmentVariable("RONALDO_TEST_DB")
            ?? "Host=localhost;Username=postgres;Password=devpass";

        var databaseName = $"ronaldo_test_{Guid.NewGuid():N}";

        connectionString = $"{serverConnection};Database={databaseName}";
    }


    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Default", connectionString);
        builder.UseSetting("Google:ClientId", "test-client-id");
        builder.UseSetting("Google:ClientSecret", "test-client-secret");

        builder.ConfigureTestServices(services =>
        {
            // Thay đăng nhập Google bằng đăng nhập giả qua header
            services.AddAuthentication(TestAuthHandler.schemeName)
                .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.schemeName, _ => { });

            // Không gửi thông báo thật trong lúc test
            services.AddSingleton<IPushNotificationSender>(PushSender);
        });
    }


    /// <summary>
    /// Tạo một user trong database và trả về HttpClient "đã đăng nhập" bằng user đó.
    /// </summary>
    public async Task<(HttpClient client, Guid userId)> CreateSignedInClientAsync(bool withCsrfHeader = true)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var user = new AppUser
        {
            GoogleSubject = Guid.NewGuid().ToString(),
            Email = $"{Guid.NewGuid():N}@example.com",
            DisplayName = "Test user",
        };

        db.Users.Add(user);
        await db.SaveChangesAsync();


        var client = CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.userIdHeader, user.Id.ToString());
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        if (withCsrfHeader)
        {
            client.DefaultRequestHeaders.Add("X-Requested-With", "fetch");
        }

        return (client, user.Id);
    }


    public override async ValueTask DisposeAsync()
    {
        using (var scope = Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.EnsureDeletedAsync();
        }

        await base.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}
