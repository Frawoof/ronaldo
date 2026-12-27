using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Services;

/// <summary>
/// Chạy ngầm, mỗi 6 giờ xóa hẳn các deadline và note đã xóa quá 30 ngày.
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
        // Quy tắc ai được gọi IgnoreQueryFilters(): xem README.
        var deletedCount = await db.Deadlines
            .IgnoreQueryFilters()
            .Where(d => d.DeletedAt != null && d.DeletedAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        var deletedNoteCount = await db.SubjectNotes
            .IgnoreQueryFilters()
            .Where(n => n.DeletedAt != null && n.DeletedAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        if (deletedCount + deletedNoteCount > 0)
        {
            logger.LogInformation(
                "Đã xóa hẳn {DeadlineCount} deadline và {NoteCount} note đã xóa quá lâu", deletedCount, deletedNoteCount);
        }
    }
}
