using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// Chia sẻ deadline cho người khác xem.
/// - Chủ deadline: /api/deadlines/{id}/shares (thêm, xem, gỡ người được chia sẻ)
/// - Người được chia sẻ: /api/shared-with-me (xem, tự bỏ theo dõi)
/// </summary>
public static class ShareEndpoints
{
    private const int maxSharesPerDeadline = 20;


    public static RouteGroupBuilder MapShareEndpoints(this IEndpointRouteBuilder app)
    {
        var ownerGroup = app.MapGroup("/api/deadlines/{id:guid}/shares");

        ownerGroup.MapGet("/", GetRecipients);
        ownerGroup.MapPost("/", AddRecipient);
        ownerGroup.MapDelete("/{userId:guid}", RemoveRecipient);

        return ownerGroup;
    }


    public static RouteGroupBuilder MapSharedWithMeEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/shared-with-me");

        group.MapGet("/", GetSharedWithMe);
        group.MapDelete("/{id:guid}", Leave);

        return group;
    }


    // ---------- Phía chủ deadline ----------

    private static async Task<IResult> GetRecipients(Guid id, AppDbContext db)
    {
        if (!await OwnsActiveDeadline(db, id))
        {
            return Results.NotFound();
        }

        return Results.Ok(await LoadRecipients(db, id));
    }


    private static async Task<IResult> AddRecipient(Guid id, AddShareRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        if (!await OwnsActiveDeadline(db, id))
        {
            return Results.NotFound();
        }

        var email = request.Email?.Trim().ToLowerInvariant() ?? "";

        var recipient = await db.Users.SingleOrDefaultAsync(user => user.Email.ToLower() == email);

        if (recipient is null)
        {
            return EmailProblem("Chưa có ai dùng Ronaldo với email này. Người đó cần đăng nhập Ronaldo ít nhất một lần.");
        }

        if (recipient.Id == currentUser.UserId)
        {
            return EmailProblem("Không cần chia sẻ cho chính mình.");
        }


        // db.DeadlineShares đã lọc theo chủ deadline nên chỉ thấy các lượt chia sẻ của mình
        var existingShares = await db.DeadlineShares.Where(share => share.DeadlineId == id).ToListAsync();

        if (existingShares.All(share => share.SharedWithUserId != recipient.Id))
        {
            if (existingShares.Count >= maxSharesPerDeadline)
            {
                return EmailProblem($"Mỗi deadline chia sẻ tối đa {maxSharesPerDeadline} người.");
            }

            db.DeadlineShares.Add(new DeadlineShare { DeadlineId = id, SharedWithUserId = recipient.Id });
            await db.SaveChangesAsync();
        }

        return Results.Ok(await LoadRecipients(db, id));
    }


    private static async Task<IResult> RemoveRecipient(Guid id, Guid userId, AppDbContext db)
    {
        if (!await OwnsActiveDeadline(db, id))
        {
            return Results.NotFound();
        }

        await db.DeadlineShares
            .Where(share => share.DeadlineId == id && share.SharedWithUserId == userId)
            .ExecuteDeleteAsync();

        return Results.Ok(await LoadRecipients(db, id));
    }


    // ---------- Phía người được chia sẻ ----------

    private static async Task<IResult> GetSharedWithMe(AppDbContext db, ICurrentUser currentUser)
    {
        return Results.Ok(await SharedDeadlineQueries.GetSharedWithUserAsync(db, currentUser.UserId));
    }


    private static async Task<IResult> Leave(Guid id, AppDbContext db, ICurrentUser currentUser)
    {
        var removedCount = await SharedDeadlineQueries.LeaveAsync(db, currentUser.UserId, id);

        return removedCount > 0 ? Results.NoContent() : Results.NotFound();
    }


    // ---------- Hàm dùng chung ----------

    /// <summary>db.Deadlines đã lọc theo user: chỉ true khi deadline là của mình và chưa vào thùng rác.</summary>
    private static Task<bool> OwnsActiveDeadline(AppDbContext db, Guid deadlineId)
    {
        return db.Deadlines.AnyAsync(deadline => deadline.Id == deadlineId && deadline.DeletedAt == null);
    }


    private static Task<List<ShareRecipientResponse>> LoadRecipients(AppDbContext db, Guid deadlineId)
    {
        return db.DeadlineShares
            .Where(share => share.DeadlineId == deadlineId)
            .Join(db.Users, share => share.SharedWithUserId, user => user.Id, (share, user) => user)
            // Sắp xếp trước khi tạo record: EF Core không dịch được OrderBy trên record sang SQL
            .OrderBy(user => user.DisplayName)
            .Select(user => new ShareRecipientResponse(user.Id, user.Email, user.DisplayName))
            .ToListAsync();
    }


    private static IResult EmailProblem(string message)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = [message] });
    }
}
