using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API thêm / sửa / xóa deadline.
/// Mọi truy vấn đã được AppDbContext tự lọc theo user đang đăng nhập,
/// nên deadline của người khác sẽ trả về 404 như thể không tồn tại.
/// </summary>
public static class DeadlineEndpoints
{
    private static readonly List<int> defaultReminderOffsets = [1440, 60];

    private const int minSnoozeMinutes = 5;

    private const int maxSnoozeMinutes = 24 * 60;


    public static RouteGroupBuilder MapDeadlineEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/deadlines");

        group.MapGet("/", GetDeadlines);
        group.MapPost("/", CreateDeadline);
        group.MapPut("/{id:guid}", UpdateDeadline);

        group.MapPost("/{id:guid}/complete", CompleteDeadline);
        group.MapPost("/{id:guid}/reopen", ReopenDeadline);
        group.MapPost("/{id:guid}/snooze", SnoozeDeadline);
        group.MapPost("/{id:guid}/checklist/{itemId:guid}/toggle", ToggleChecklistItem);

        group.MapDelete("/{id:guid}", MoveToTrash);
        group.MapPost("/{id:guid}/restore", RestoreFromTrash);
        group.MapDelete("/{id:guid}/permanent", DeletePermanently);

        return group;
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
        var errors = await ValidateAsync(request, db);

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
        var errors = await ValidateAsync(request, db);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var deadline = await FindActiveDeadline(db, id);

        if (deadline is null)
        {
            return Results.NotFound();
        }

        var oldDueAt = deadline.DueAt;

        ApplyRequest(deadline, request);

        // Đổi hạn chót → các lời nhắc đã gửi không còn đúng nữa, cho phép gửi lại
        if (deadline.DueAt != oldDueAt)
        {
            await db.ReminderLogs.Where(log => log.DeadlineId == id).ExecuteDeleteAsync();
        }

        await db.SaveChangesAsync();

        return Results.Ok(DeadlineResponse.FromEntity(deadline));
    }


    /// <summary>
    /// Đánh dấu xong. Deadline lặp lại thì tạo luôn kỳ tiếp theo.
    /// </summary>
    private static async Task<IResult> CompleteDeadline(Guid id, AppDbContext db)
    {
        var deadline = await FindActiveDeadline(db, id);

        if (deadline is null)
        {
            return Results.NotFound();
        }

        Deadline? nextOccurrence = null;
        var now = DateTime.UtcNow;

        // Chỉ tạo kỳ sau ở lần đánh dấu xong đầu tiên, tránh tạo trùng khi bấm lại
        if (deadline.CompletedAt is null && deadline.Recurrence != DeadlineRecurrence.None)
        {
            nextOccurrence = RecurrenceCalculator.CreateNextOccurrence(deadline, now);
            db.Deadlines.Add(nextOccurrence);
        }

        deadline.CompletedAt ??= now;
        deadline.SnoozedUntil = null;
        deadline.UpdatedAt = now;

        await db.SaveChangesAsync();

        return Results.Ok(new CompleteDeadlineResponse(
            DeadlineResponse.FromEntity(deadline),
            nextOccurrence is null ? null : DeadlineResponse.FromEntity(nextOccurrence)));
    }


    private static Task<IResult> ReopenDeadline(Guid id, AppDbContext db)
    {
        return ChangeActiveDeadline(db, id, deadline => deadline.CompletedAt = null);
    }


    /// <summary>
    /// "Nhắc lại sau" từ nút trên thông báo.
    /// </summary>
    private static async Task<IResult> SnoozeDeadline(Guid id, SnoozeRequest request, AppDbContext db)
    {
        if (request.Minutes is < minSnoozeMinutes or > maxSnoozeMinutes)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["minutes"] = [$"Chỉ nhắc lại sau {minSnoozeMinutes} phút đến 24 giờ."],
            });
        }

        return await ChangeActiveDeadline(db, id,
            deadline => deadline.SnoozedUntil = DateTime.UtcNow.AddMinutes(request.Minutes));
    }


    private static async Task<IResult> ToggleChecklistItem(Guid id, Guid itemId, AppDbContext db)
    {
        var deadline = await FindActiveDeadline(db, id);
        var item = deadline?.Checklist.FirstOrDefault(i => i.Id == itemId);

        if (deadline is null || item is null)
        {
            return Results.NotFound();
        }

        item.IsDone = !item.IsDone;
        deadline.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return Results.Ok(DeadlineResponse.FromEntity(deadline));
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


    /// <summary>
    /// Kiểm tra dữ liệu + kiểm tra tag có thuộc về người dùng không.
    /// db.Tags đã tự lọc theo user, nên tag của người khác coi như không tồn tại.
    /// </summary>
    private static async Task<Dictionary<string, string[]>> ValidateAsync(SaveDeadlineRequest request, AppDbContext db)
    {
        var errors = SaveDeadlineRequestValidator.Validate(request);

        if (request.TagId is { } tagId && !await db.Tags.AnyAsync(t => t.Id == tagId))
        {
            errors["tagId"] = ["Tag không tồn tại."];
        }

        return errors;
    }


    private static void ApplyRequest(Deadline deadline, SaveDeadlineRequest request)
    {
        deadline.Title = request.Title.Trim();
        deadline.DueAt = request.DueAt.UtcDateTime;
        deadline.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        deadline.Link = string.IsNullOrWhiteSpace(request.Link) ? null : request.Link.Trim();

        deadline.Priority = request.Priority;
        deadline.Kind = request.Kind;
        deadline.TagId = request.TagId;
        deadline.Recurrence = request.Recurrence;

        // Bỏ mốc trùng, sắp từ xa tới gần: [1440, 60] = trước 1 ngày, trước 1 giờ
        deadline.ReminderOffsetsMinutes = (request.ReminderOffsetsMinutes ?? defaultReminderOffsets)
            .Distinct()
            .OrderDescending()
            .ToList();

        deadline.Checklist = (request.Checklist ?? [])
            .Select(item => new ChecklistItem
            {
                Id = item.Id ?? Guid.NewGuid(),
                Title = item.Title.Trim(),
                IsDone = item.IsDone,
            })
            .ToList();

        deadline.UpdatedAt = DateTime.UtcNow;
    }
}
