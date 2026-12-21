namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Khóa VAPID để gửi thông báo đẩy, đọc từ cấu hình "WebPush:*".
/// Tạo khóa bằng: npx web-push generate-vapid-keys
/// Chưa cấu hình thì tính năng thông báo tự tắt, app vẫn chạy bình thường.
/// </summary>
public class PushOptions
{
    public const string sectionName = "WebPush";

    public string PublicKey { get; set; } = "";

    public string PrivateKey { get; set; } = "";

    /// <summary>Địa chỉ liên hệ cho dịch vụ push, dạng "mailto:ban@gmail.com".</summary>
    public string Subject { get; set; } = "mailto:admin@example.com";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(PublicKey) && !string.IsNullOrWhiteSpace(PrivateKey);


    /// <summary>
    /// Dịch vụ push bắt buộc Subject dạng "mailto:..." hoặc "https://...".
    /// Lỡ chỉ nhập email (rất hay gặp) thì tự thêm "mailto:" thay vì để gửi thất bại.
    /// </summary>
    public static string NormalizeSubject(string subject)
    {
        var trimmed = subject.Trim();

        var hasValidPrefix = trimmed.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase)
            || trimmed.StartsWith("https://", StringComparison.OrdinalIgnoreCase);

        return !hasValidPrefix && trimmed.Contains('@') ? $"mailto:{trimmed}" : trimmed;
    }
}
