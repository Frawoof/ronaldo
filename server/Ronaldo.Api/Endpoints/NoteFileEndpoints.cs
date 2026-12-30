using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API file đính kèm của note. db.SubjectNotes, db.NoteFiles tự lọc theo user đang đăng nhập.
/// </summary>
public static class NoteFileEndpoints
{
    public static RouteGroupBuilder MapNoteFileEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/notes/{noteId:guid}/files");

        group.MapPost("/", UploadFile);
        group.MapGet("/{fileId:guid}", DownloadFile);
        group.MapDelete("/{fileId:guid}", DeleteFile);

        return group;
    }


    /// <summary>
    /// POST /api/notes/{noteId}/files?name=De-cuong.docx, thân request là nội dung file.
    /// </summary>
    private static async Task<IResult> UploadFile(
        Guid noteId,
        string? name,
        HttpRequest request,
        AppDbContext db,
        ICurrentUser currentUser,
        CancellationToken cancellationToken)
    {
        var note = await FindNoteAsync(db, noteId);

        if (note is null)
        {
            return Results.NotFound();
        }

        var fileName = NoteFileRules.CleanName(name);

        if (NoteFileRules.FindContentType(fileName) is null)
        {
            return FileProblem($"Không nhận loại file này: {fileName}");
        }

        if (note.Files.Count >= NoteFileRules.maxFilesPerNote)
        {
            return FileProblem($"Mỗi note tối đa {NoteFileRules.maxFilesPerNote} file.");
        }

        var bytes = await ReadBodyAsync(request, cancellationToken);

        if (bytes is null)
        {
            return FileProblem($"File \"{fileName}\" nặng quá 10MB.");
        }

        if (bytes.Length == 0)
        {
            return FileProblem($"File \"{fileName}\" trống.");
        }

        var usedByUser = await db.NoteFiles.SumAsync(f => (long)f.SizeBytes, cancellationToken);

        if (usedByUser + bytes.Length > NoteFileRules.maxBytesPerUser)
        {
            return FileProblem("Bạn đã dùng hết 100MB cho file đính kèm. Xóa bớt file (hoặc xóa hẳn note trong Thùng rác) rồi thử lại.");
        }

        if (await SumAllUsersAsync(db, cancellationToken) + bytes.Length > NoteFileRules.maxBytesInTotal)
        {
            return FileProblem("Kho file chung của app đã đầy, chưa thêm được file mới.");
        }

        db.NoteFiles.Add(new NoteFile
        {
            UserId = currentUser.UserId,
            NoteId = note.Id,
            Name = fileName,
            SizeBytes = bytes.Length,
            Content = new NoteFileContent { Bytes = bytes },
        });

        note.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);

        return Results.Ok(NoteResponse.FromEntity(note));
    }


    /// <summary>
    /// Luôn trả về dạng "tải xuống", trình duyệt không mở file như một trang web. Thẻ img vẫn hiện ảnh bình thường.
    /// Nội dung một file không bao giờ đổi, nên cho trình duyệt giữ lại 7 ngày để đỡ tải lại.
    /// </summary>
    private static async Task<IResult> DownloadFile(
        Guid noteId,
        Guid fileId,
        HttpResponse response,
        AppDbContext db,
        CancellationToken cancellationToken)
    {
        var file = await db.NoteFiles
            .Where(f => f.Id == fileId && f.NoteId == noteId)
            .Select(f => new { f.Name, f.Content!.Bytes })
            .SingleOrDefaultAsync(cancellationToken);

        if (file is null)
        {
            return Results.NotFound();
        }

        response.Headers.CacheControl = "private, max-age=604800, immutable";

        return Results.File(file.Bytes, NoteFileRules.FindContentType(file.Name) ?? "application/octet-stream", file.Name);
    }


    private static async Task<IResult> DeleteFile(Guid noteId, Guid fileId, AppDbContext db)
    {
        var note = await FindNoteAsync(db, noteId);
        var file = note?.Files.SingleOrDefault(f => f.Id == fileId);

        if (note is null || file is null)
        {
            return Results.NotFound();
        }

        note.Files.Remove(file);
        note.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        return Results.Ok(NoteResponse.FromEntity(note));
    }


    // ---------- Hàm dùng chung ----------

    private static Task<SubjectNote?> FindNoteAsync(AppDbContext db, Guid noteId)
    {
        return db.SubjectNotes.SingleOrDefaultAsync(n => n.Id == noteId && n.DeletedAt == null);
    }


    /// <summary>Đọc nội dung file, dừng ngay khi quá giới hạn (trả về null) để không tốn bộ nhớ.</summary>
    private static async Task<byte[]?> ReadBodyAsync(HttpRequest request, CancellationToken cancellationToken)
    {
        if (request.ContentLength > NoteFileRules.maxFileBytes)
        {
            return null;
        }

        using var content = new MemoryStream();
        var buffer = new byte[81920];
        int readCount;

        while ((readCount = await request.Body.ReadAsync(buffer, cancellationToken)) > 0)
        {
            if (content.Length + readCount > NoteFileRules.maxFileBytes)
            {
                return null;
            }

            content.Write(buffer, 0, readCount);
        }

        return content.ToArray();
    }


    /// <summary>
    /// Tổng dung lượng của mọi người dùng. Viết SQL riêng vì db.NoteFiles chỉ thấy file của người đang đăng nhập;
    /// câu này chỉ trả về đúng một con số tổng, không lộ dữ liệu của ai.
    /// </summary>
    private static Task<long> SumAllUsersAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        return db.Database
            .SqlQuery<long>($"""SELECT COALESCE(SUM("SizeBytes"), 0)::bigint AS "Value" FROM "NoteFiles" """)
            .SingleAsync(cancellationToken);
    }


    private static IResult FileProblem(string message)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["file"] = [message] });
    }
}
