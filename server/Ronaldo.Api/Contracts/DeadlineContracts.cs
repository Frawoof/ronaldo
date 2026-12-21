using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

/// <summary>
/// Dữ liệu React gửi lên khi thêm hoặc sửa deadline.
/// Không có UserId: chủ sở hữu luôn lấy từ cookie.
/// Các trường từ Priority trở đi có giá trị mặc định nên không bắt buộc gửi.
/// </summary>
public record SaveDeadlineRequest(
    string Title,
    DateTimeOffset DueAt,
    string? Note,
    string? Link,
    DeadlinePriority Priority = DeadlinePriority.Normal,
    Guid? TagId = null,
    DeadlineRecurrence Recurrence = DeadlineRecurrence.None,
    List<int>? ReminderOffsetsMinutes = null,
    List<ChecklistItemRequest>? Checklist = null,
    DeadlineKind Kind = DeadlineKind.Assignment);


/// <summary>Id để trống nghĩa là bước mới.</summary>
public record ChecklistItemRequest(Guid? Id, string Title, bool IsDone);


public record SnoozeRequest(int Minutes);


/// <summary>
/// Dữ liệu trả về cho React.
/// </summary>
public record DeadlineResponse(
    Guid Id,
    string Title,
    DateTime DueAt,
    string? Note,
    string? Link,
    DeadlinePriority Priority,
    DeadlineKind Kind,
    Guid? TagId,
    DeadlineRecurrence Recurrence,
    List<int> ReminderOffsetsMinutes,
    List<ChecklistItem> Checklist,
    DateTime? CompletedAt,
    DateTime? DeletedAt,
    DateTime CreatedAt,
    DateTime UpdatedAt)
{
    public static DeadlineResponse FromEntity(Deadline deadline) => new(
        deadline.Id,
        deadline.Title,
        deadline.DueAt,
        deadline.Note,
        deadline.Link,
        deadline.Priority,
        deadline.Kind,
        deadline.TagId,
        deadline.Recurrence,
        deadline.ReminderOffsetsMinutes,
        deadline.Checklist,
        deadline.CompletedAt,
        deadline.DeletedAt,
        deadline.CreatedAt,
        deadline.UpdatedAt);
}


/// <summary>
/// Kết quả khi đánh dấu xong. Deadline lặp lại thì có thêm kỳ tiếp theo vừa được tạo.
/// </summary>
public record CompleteDeadlineResponse(DeadlineResponse Deadline, DeadlineResponse? NextOccurrence);


public static class SaveDeadlineRequestValidator
{
    private const int maxTitleLength = 200;

    private const int maxNoteLength = 4000;

    private const int maxLinkLength = 2000;

    private const int maxReminders = 5;

    /// <summary>Nhắc sớm nhất 30 ngày trước hạn.</summary>
    private const int maxReminderOffsetMinutes = 30 * 24 * 60;

    private const int maxChecklistItems = 30;


    /// <summary>
    /// Trả về danh sách lỗi theo từng trường; rỗng nghĩa là hợp lệ.
    /// (Việc tag có thuộc về người dùng hay không được kiểm tra riêng trong endpoint.)
    /// </summary>
    public static Dictionary<string, string[]> Validate(SaveDeadlineRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        var title = request.Title?.Trim() ?? "";

        if (title.Length == 0)
        {
            errors["title"] = ["Tên deadline không được để trống."];
        }
        else if (title.Length > maxTitleLength)
        {
            errors["title"] = [$"Tên deadline tối đa {maxTitleLength} ký tự."];
        }

        if (request.Note?.Length > maxNoteLength)
        {
            errors["note"] = [$"Ghi chú tối đa {maxNoteLength} ký tự."];
        }

        if (!string.IsNullOrWhiteSpace(request.Link) && !IsSafeLink(request.Link))
        {
            errors["link"] = ["Link phải bắt đầu bằng https://"];
        }

        if (!Enum.IsDefined(request.Priority))
        {
            errors["priority"] = ["Mức ưu tiên không hợp lệ."];
        }

        if (!Enum.IsDefined(request.Kind))
        {
            errors["kind"] = ["Loại deadline không hợp lệ."];
        }

        if (!Enum.IsDefined(request.Recurrence))
        {
            errors["recurrence"] = ["Kiểu lặp lại không hợp lệ."];
        }


        var reminderOffsets = request.ReminderOffsetsMinutes ?? [];

        if (reminderOffsets.Count > maxReminders)
        {
            errors["reminderOffsetsMinutes"] = [$"Tối đa {maxReminders} mốc nhắc."];
        }
        else if (reminderOffsets.Any(offset => offset < 0 || offset > maxReminderOffsetMinutes))
        {
            errors["reminderOffsetsMinutes"] = ["Mốc nhắc phải trong khoảng 0 đến 30 ngày trước hạn."];
        }


        var checklist = request.Checklist ?? [];

        if (checklist.Count > maxChecklistItems)
        {
            errors["checklist"] = [$"Tối đa {maxChecklistItems} bước nhỏ."];
        }
        else if (checklist.Any(item => string.IsNullOrWhiteSpace(item.Title) || item.Title.Trim().Length > maxTitleLength))
        {
            errors["checklist"] = [$"Mỗi bước nhỏ cần có tên, tối đa {maxTitleLength} ký tự."];
        }

        return errors;
    }


    /// <summary>
    /// Chỉ nhận link https hợp lệ, chặn kiểu "javascript:..." dùng để tấn công XSS.
    /// </summary>
    private static bool IsSafeLink(string link)
    {
        return link.Length <= maxLinkLength
            && Uri.TryCreate(link.Trim(), UriKind.Absolute, out var uri)
            && uri.Scheme == Uri.UriSchemeHttps;
    }
}
