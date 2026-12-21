using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API thêm / sửa / xóa deadline.
/// Mọi truy vấn đã được AppDbContext tự lọc theo user đang đăng nhập,
/// nên deadline của người khác sẽ trả về 404 như thể không tồn tại.
/// </summary>
public static class DeadlineEndpoints
{
    public static void MapDeadlineEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/deadlines");

        group.MapGet("/", GetDeadlines);
        group.MapPost("/", CreateDeadline);
        group.MapPut("/{id:guid}", UpdateDeadline);

        group.MapPost("/{id:guid}/complete", CompleteDeadline);
        group.MapPost("/{id:guid}/reopen", ReopenDeadline);

        group.MapDelete("/{id:guid}", MoveToTrash);
        group.MapPost("/{id:guid}/restore", RestoreFromTrash);
        group.MapDelete("/{id:guid}/permanent", DeletePermanently);
    }


    /// <summary>
    /// GET /api/deadlines          → các deadline chưa xóa
    /// GET /api/deadlines?trash=true → các deadline trong thùng rác
    /// </summary>
    private static async Task<IResult> GetDeadlines(AppDbContext db, bool trash = false)
    {
        var query = trash
            ? db.Deadlines.Where(d => d.DeletedAt != null).OrderByDescending(d => d.DeletedAt)
            : db.Deadlines.Where(d => d.DeletedAt == null).OrderBy(d => d.DueAt);

        var deadlines = await query.ToListAsync();

        return Results.Ok(deadlines.Select(DeadlineResponse.FromEntity));
    }


    private static async Task<IResult> CreateDeadline(
        SaveDeadlineRequest request,
        AppDbContext db,
        ICurrentUser currentUser)
    {
        var errors = SaveDeadlineRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var deadline = new Deadline
        {
            UserId = currentUser.UserId,
        };

        ApplyRequest(deadline, request);

        db.Deadlines.Add(deadline);
        await db.SaveChangesAsync();

        return Results.Created($"/api/deadlines/{deadline.Id}", DeadlineResponse.FromEntity(deadline));
    }


    private static async Task<IResult> UpdateDeadline(Guid id, SaveDeadlineRequest request, AppDbContext db)
    {
        var errors = SaveDeadlineRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var deadline = await FindActiveDeadline(db, id);

        if (deadline is null)
        {
            return Results.NotFound();
        }

        ApplyRequest(deadline, request);
        await db.SaveChangesAsync();

        return Results.Ok(DeadlineResponse.FromEntity(deadline));
    }


    private static Task<IResult> CompleteDeadline(Guid id, AppDbContext db)
    {
        return ChangeActiveDeadline(db, id, deadline => deadline.CompletedAt = DateTime.UtcNow);
    }


    private static Task<IResult> ReopenDeadline(Guid id, AppDbContext db)
    {
        return ChangeActiveDeadline(db, id, deadline => deadline.CompletedAt = null);
    }


    private static Task<IResult> MoveToTrash(Guid id, AppDbContext db)
    {
        return ChangeActiveDeadline(db, id, deadline => deadline.DeletedAt = DateTime.UtcNow);
    }


    private static async Task<IResult> RestoreFromTrash(Guid id, AppDbContext db)
    {
        var deadline = await db.Deadlines.SingleOrDefaultAsync(d => d.Id == id && d.DeletedAt != null);

        if (deadline is null)
        {
            return Results.NotFound();
        }

        deadline.DeletedAt = null;
        deadline.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        return Results.Ok(DeadlineResponse.FromEntity(deadline));
    }


    /// <summary>
    /// Chỉ xóa hẳn được deadline đang nằm trong thùng rác.
    /// </summary>
    private static async Task<IResult> DeletePermanently(Guid id, AppDbContext db)
    {
        var deadline = await db.Deadlines.SingleOrDefaultAsync(d => d.Id == id && d.DeletedAt != null);

        if (deadline is null)
        {
            return Results.NotFound();
        }

        db.Deadlines.Remove(deadline);
        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    // ---------- Hàm dùng chung ----------

    private static Task<Deadline?> FindActiveDeadline(AppDbContext db, Guid id)
    {
        return db.Deadlines.SingleOrDefaultAsync(d => d.Id == id && d.DeletedAt == null);
    }


    private static async Task<IResult> ChangeActiveDeadline(AppDbContext db, Guid id, Action<Deadline> change)
    {
        var deadline = await FindActiveDeadline(db, id);

        if (deadline is null)
        {
            return Results.NotFound();
        }

        change(deadline);
        deadline.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        return Results.Ok(DeadlineResponse.FromEntity(deadline));
    }


    private static void ApplyRequest(Deadline deadline, SaveDeadlineRequest request)
    {
        deadline.Title = request.Title.Trim();
        deadline.DueAt = request.DueAt.UtcDateTime;
        deadline.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        deadline.Link = string.IsNullOrWhiteSpace(request.Link) ? null : request.Link.Trim();
        deadline.UpdatedAt = DateTime.UtcNow;
    }
}
