using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

/// <summary>
/// Dữ liệu React gửi lên khi thêm hoặc sửa deadline.
/// Không có UserId: chủ sở hữu luôn lấy từ cookie.
/// </summary>
public record SaveDeadlineRequest(
    string Title,
    DateTimeOffset DueAt,
    string? Note,
    string? Link);


/// <summary>
/// Dữ liệu trả về cho React.
/// </summary>
public record DeadlineResponse(
    Guid Id,
    string Title,
    DateTime DueAt,
    string? Note,
    string? Link,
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
        deadline.CompletedAt,
        deadline.DeletedAt,
        deadline.CreatedAt,
        deadline.UpdatedAt);
}


public static class SaveDeadlineRequestValidator
{
    private const int maxTitleLength = 200;

    private const int maxNoteLength = 4000;

    private const int maxLinkLength = 2000;


    /// <summary>
    /// Trả về danh sách lỗi theo từng trường; rỗng nghĩa là hợp lệ.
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
