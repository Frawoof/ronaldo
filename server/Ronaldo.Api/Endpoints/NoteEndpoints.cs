using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API note theo môn học. db.SubjectNotes tự lọc theo user đang đăng nhập.
/// </summary>
public static class NoteEndpoints
{
    private const int maxNotesPerUser = 1000;


    public static RouteGroupBuilder MapNoteEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/notes");

        group.MapGet("/", GetNotes);
        group.MapPost("/", CreateNote);
        group.MapPut("/order", ReorderNotes);
        group.MapPut("/{id:guid}", UpdateNote);
        group.MapPut("/{id:guid}/pin", PinNote);
        group.MapDelete("/{id:guid}", DeleteNote);
        group.MapPost("/{id:guid}/restore", RestoreNote);
        group.MapDelete("/{id:guid}/permanent", DeletePermanently);

        return group;
    }


    /// <summary>
    /// GET /api/notes            → mọi note chưa xóa; lọc theo môn, tìm kiếm và sắp xếp làm ở client
    /// GET /api/notes?trash=true → các note trong thùng rác, vừa xóa đứng đầu
    /// </summary>
    private static async Task<IResult> GetNotes(AppDbContext db, bool trash = false)
    {
        var query = trash
            ? db.SubjectNotes.Where(n => n.DeletedAt != null).OrderByDescending(n => n.DeletedAt)
            : db.SubjectNotes.Where(n => n.DeletedAt == null).OrderBy(n => n.SortOrder);

        var notes = await query.ToListAsync();

        return Results.Ok(notes.Select(NoteResponse.FromEntity));
    }


    private static async Task<IResult> CreateNote(SaveNoteRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = await ValidateAsync(request, db);

        if (errors.Count == 0 && await db.SubjectNotes.CountAsync(n => n.DeletedAt == null) >= maxNotesPerUser)
        {
            errors["content"] = [$"Tối đa {maxNotesPerUser} note."];
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var note = new SubjectNote
        {
            UserId = currentUser.UserId,
            SortOrder = await FindTopSortOrderAsync(db),
        };

        ApplyRequest(note, request);

        db.SubjectNotes.Add(note);
        await db.SaveChangesAsync();

        return Results.Created($"/api/notes/{note.Id}", NoteResponse.FromEntity(note));
    }


    private static async Task<IResult> UpdateNote(Guid id, SaveNoteRequest request, AppDbContext db)
    {
        var errors = await ValidateAsync(request, db);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        return await ChangeNoteAsync(db, id, async note =>
        {
            // Chuyển sang môn khác thì đứng đầu môn mới, cho dễ thấy
            if (note.TagId != request.TagId)
            {
                note.SortOrder = await FindTopSortOrderAsync(db);
            }

            ApplyRequest(note, request);
            note.UpdatedAt = DateTime.UtcNow;
        });
    }


    private static Task<IResult> PinNote(Guid id, PinNoteRequest request, AppDbContext db)
    {
        return ChangeNoteAsync(db, id, note =>
        {
            note.IsPinned = request.IsPinned;
            return Task.CompletedTask;
        });
    }


    /// <summary>
    /// Lưu thứ tự vừa kéo thả. Id không phải của mình (hoặc đã xóa) bị bỏ qua.
    /// </summary>
    private static async Task<IResult> ReorderNotes(ReorderNotesRequest request, AppDbContext db)
    {
        var noteIds = request.NoteIds ?? [];

        if (noteIds.Count is 0 or > maxNotesPerUser)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["noteIds"] = ["Danh sách note không hợp lệ."],
            });
        }

        var notes = await db.SubjectNotes
            .Where(n => n.DeletedAt == null && noteIds.Contains(n.Id))
            .ToListAsync();

        foreach (var note in notes)
        {
            note.SortOrder = noteIds.IndexOf(note.Id);
        }

        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    /// <summary>
    /// Chuyển vào thùng rác, khôi phục được nguyên vẹn. TrashCleanupService xóa hẳn sau 30 ngày.
    /// </summary>
    private static Task<IResult> DeleteNote(Guid id, AppDbContext db)
    {
        return ChangeNoteAsync(db, id, note =>
        {
            note.DeletedAt = DateTime.UtcNow;
            return Task.CompletedTask;
        });
    }


    private static async Task<IResult> RestoreNote(Guid id, AppDbContext db)
    {
        var note = await db.SubjectNotes.SingleOrDefaultAsync(n => n.Id == id && n.DeletedAt != null);

        if (note is null)
        {
            return Results.NotFound();
        }

        note.DeletedAt = null;
        await db.SaveChangesAsync();

        return Results.Ok(NoteResponse.FromEntity(note));
    }


    /// <summary>
    /// Chỉ xóa hẳn được note đang nằm trong thùng rác.
    /// </summary>
    private static async Task<IResult> DeletePermanently(Guid id, AppDbContext db)
    {
        var note = await db.SubjectNotes.SingleOrDefaultAsync(n => n.Id == id && n.DeletedAt != null);

        if (note is null)
        {
            return Results.NotFound();
        }

        db.SubjectNotes.Remove(note);
        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    // ---------- Hàm dùng chung ----------

    private static async Task<IResult> ChangeNoteAsync(AppDbContext db, Guid id, Func<SubjectNote, Task> change)
    {
        var note = await db.SubjectNotes.SingleOrDefaultAsync(n => n.Id == id && n.DeletedAt == null);

        if (note is null)
        {
            return Results.NotFound();
        }

        await change(note);
        await db.SaveChangesAsync();

        return Results.Ok(NoteResponse.FromEntity(note));
    }


    private static async Task<Dictionary<string, string[]>> ValidateAsync(SaveNoteRequest request, AppDbContext db)
    {
        var errors = SaveNoteRequestValidator.Validate(request);

        // db.Tags đã lọc theo user → tag của người khác coi như không tồn tại
        if (request.TagId is not null && !await db.Tags.AnyAsync(t => t.Id == request.TagId))
        {
            errors["tagId"] = ["Môn này không còn nữa, chọn môn khác."];
        }

        return errors;
    }


    private static void ApplyRequest(SubjectNote note, SaveNoteRequest request)
    {
        note.Title = request.Title?.Trim() ?? "";
        note.Content = request.Content?.Trim() ?? "";
        note.TagId = request.TagId;
    }


    /// <summary>Số thứ tự để note đứng trước mọi note khác.</summary>
    private static async Task<int> FindTopSortOrderAsync(AppDbContext db)
    {
        return (await db.SubjectNotes.MinAsync(n => (int?)n.SortOrder) ?? 0) - 1;
    }
}
