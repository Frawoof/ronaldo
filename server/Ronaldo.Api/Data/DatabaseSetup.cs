using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace Ronaldo.Api.Data;

public static class DatabaseSetup
{
    public static IServiceCollection AddAppDatabase(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Default")
            ?? throw new InvalidOperationException("Thiếu cấu hình ConnectionStrings:Default");

        services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

        // Lưu khóa mã hóa cookie vào database (xem AppDbContext.DataProtectionKeys)
        services.AddDataProtection()
            .SetApplicationName("Ronaldo")
            .PersistKeysToDbContext<AppDbContext>();

        return services;
    }


    /// <summary>
    /// Tự chạy các migration còn thiếu mỗi lần app khởi động.
    /// </summary>
    public static async Task ApplyMigrationsAsync(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await db.Database.MigrateAsync();
    }
}
