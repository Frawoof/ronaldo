using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

public record SaveNoteRequest(string? Title, string? Content, Guid? TagId = null);


public record PinNoteRequest(bool IsPinned);


/// <summary>Id các note theo đúng thứ tự người dùng vừa kéo thả.</summary>
public record ReorderNotesRequest(List<Guid>? NoteIds);


public record NoteResponse(
    Guid Id,
    Guid? TagId,
    string Title,
    string Content,
    bool IsPinned,
    int SortOrder,
    DateTime? DeletedAt,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    List<NoteFileResponse> Files)
{
    public static NoteResponse FromEntity(SubjectNote note) => new(
        note.Id,
        note.TagId,
        note.Title,
        note.Content,
        note.IsPinned,
        note.SortOrder,
        note.DeletedAt,
        note.CreatedAt,
        note.UpdatedAt,
        note.Files.OrderBy(f => f.CreatedAt).Select(NoteFileResponse.FromEntity).ToList());
}


public static class SaveNoteRequestValidator
{
    public const int maxTitleLength = 120;

    public const int maxContentLength = 8000;


    public static Dictionary<string, string[]> Validate(SaveNoteRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        var title = request.Title?.Trim() ?? "";
        var content = request.Content?.Trim() ?? "";

        if (title.Length == 0 && content.Length == 0)
        {
            errors["content"] = ["Note cần có tiêu đề hoặc nội dung."];
        }

        if (title.Length > maxTitleLength)
        {
            errors["title"] = [$"Tiêu đề tối đa {maxTitleLength} ký tự."];
        }

        if (content.Length > maxContentLength)
        {
            errors["content"] = [$"Nội dung tối đa {maxContentLength} ký tự."];
        }

        return errors;
    }
}
