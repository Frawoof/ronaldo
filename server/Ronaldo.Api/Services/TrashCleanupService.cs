using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Services;

/// <summary>
/// Chạy ngầm, mỗi 6 giờ xóa hẳn các deadline nằm trong thùng rác quá 30 ngày.
/// </summary>
public class TrashCleanupService(IServiceScopeFactory scopeFactory, ILogger<TrashCleanupService> logger)
    : BackgroundService
{
    private static readonly TimeSpan runInterval = TimeSpan.FromHours(6);

    private static readonly TimeSpan keepInTrashFor = TimeSpan.FromDays(30);


    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(runInterval);

        do
        {
            try
            {
                await DeleteExpiredTrash(stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                // Lỗi một lần (mất kết nối DB...) thì ghi log rồi chờ lượt sau, không làm sập app
                logger.LogError(exception, "Dọn thùng rác thất bại");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }


    private async Task DeleteExpiredTrash(CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var cutoff = DateTime.UtcNow - keepInTrashFor;

        // Service chạy ngầm không có người đăng nhập, nên phải bỏ bộ lọc theo user.
        // Đây là chỗ DUY NHẤT trong app được phép gọi IgnoreQueryFilters().
        var deletedCount = await db.Deadlines
            .IgnoreQueryFilters()
            .Where(d => d.DeletedAt != null && d.DeletedAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        if (deletedCount > 0)
        {
            logger.LogInformation("Đã xóa hẳn {Count} deadline quá hạn trong thùng rác", deletedCount);
        }
    }
}
