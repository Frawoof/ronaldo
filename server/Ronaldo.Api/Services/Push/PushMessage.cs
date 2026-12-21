namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Nội dung một thông báo. Service worker (client/src/sw.ts) đọc đúng các trường này.
/// </summary>
/// <param name="Tag">Thông báo cùng tag sẽ thay thế nhau thay vì chồng lên.</param>
/// <param name="DeadlineId">Có giá trị thì thông báo hiện nút "Nhắc lại sau 1 giờ" và "Đã xong".</param>
public record PushMessage(
    string Title,
    string Body,
    string Url = "/",
    string? Tag = null,
    Guid? DeadlineId = null);
