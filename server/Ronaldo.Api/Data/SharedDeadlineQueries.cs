using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Contracts;

namespace Ronaldo.Api.Data;

/// <summary>
/// Đọc các deadline NGƯỜI KHÁC chia sẻ cho mình.
///
/// Bộ lọc của Deadlines chỉ cho thấy deadline của chính mình, nên đây là chỗ duy nhất
/// trong code xử lý request được dùng IgnoreQueryFilters(). Bù lại, mọi truy vấn ở đây
/// đều bắt đầu từ bảng DeadlineShares và lọc tay theo SharedWithUserId = người đang đăng nhập.
/// Chỉ ĐỌC: sửa/xóa vẫn đi qua các endpoint thường, vốn chỉ thấy deadline của chính mình.
/// </summary>
public static class SharedDeadlineQueries
{
    public static async Task<List<SharedDeadlineResponse>> GetSharedWithUserAsync(AppDbContext db, Guid userId)
    {
        var rows = await db.DeadlineShares
            .IgnoreQueryFilters()
            .Where(share => share.SharedWithUserId == userId)
            .Where(share => share.Deadline!.DeletedAt == null)
            .Join(
                db.Users,
                share => share.Deadline!.UserId,
                owner => owner.Id,
                (share, owner) => new { share.Deadline, OwnerName = owner.DisplayName })
            .ToListAsync();

        return rows
            .Select(row => new SharedDeadlineResponse(DeadlineResponse.FromEntity(row.Deadline!), row.OwnerName))
            .OrderBy(row => row.Deadline.DueAt)
            .ToList();
    }


    /// <summary>Người được chia sẻ tự bỏ theo dõi. Chỉ xóa được dòng chia sẻ của chính mình.</summary>
    public static Task<int> LeaveAsync(AppDbContext db, Guid userId, Guid deadlineId)
    {
        return db.DeadlineShares
            .IgnoreQueryFilters()
            .Where(share => share.SharedWithUserId == userId && share.DeadlineId == deadlineId)
            .ExecuteDeleteAsync();
    }
}
