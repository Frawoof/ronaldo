using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Ronaldo.Api.Data;
using WebPush;

namespace Ronaldo.Api.Services.Push;

/// <summary>
/// Kết quả gửi: số thiết bị nhận được, và lý do lỗi của từng thiết bị không nhận được
/// (không chứa khóa bí mật, an toàn để hiện cho người dùng).
/// </summary>
public record PushSendResult(int DeliveredCount, IReadOnlyList<string> Failures);


public interface IPushNotificationSender
{
    bool IsConfigured { get; }

    /// <summary>Gửi tới mọi thiết bị đã bật thông báo của người dùng.</summary>
    Task<PushSendResult> SendToUserAsync(AppDbContext db, Guid userId, PushMessage message, CancellationToken cancellationToken = default);
}


/// <summary>
/// Gửi thông báo đẩy qua dịch vụ push của trình duyệt (Google FCM, Apple, Mozilla...).
/// Thiết bị nào đã gỡ app / tắt thông báo thì dịch vụ trả 404 hoặc 410 → xóa khỏi database.
/// </summary>
public class PushNotificationSender(
    IOptions<PushOptions> pushOptions,
    WebPushClient webPushClient,
    ILogger<PushNotificationSender> logger) : IPushNotificationSender
{
    /// <summary>Thông báo không tới được trong 1 ngày (máy tắt...) thì bỏ, khỏi nhắc chuyện cũ.</summary>
    private const int timeToLiveSeconds = 24 * 60 * 60;

    private static readonly JsonSerializerOptions jsonOptions = new(JsonSerializerDefaults.Web);

    private readonly PushOptions options = pushOptions.Value;


    public bool IsConfigured => options.IsConfigured;


    public async Task<PushSendResult> SendToUserAsync(
        AppDbContext db,
        Guid userId,
        PushMessage message,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            return new PushSendResult(0, ["Máy chủ chưa cấu hình khóa VAPID."]);
        }

        // Có thể chạy từ service ngầm (không có người đăng nhập) nên lọc user bằng tay
        var devices = await db.PushDevices
            .IgnoreQueryFilters()
            .Where(device => device.UserId == userId)
            .ToListAsync(cancellationToken);

        if (devices.Count == 0)
        {
            return new PushSendResult(0, ["Chưa có thiết bị nào bật thông báo."]);
        }

        // Cắt khoảng trắng thừa do copy/dán khóa
        var vapidDetails = new VapidDetails(
            PushOptions.NormalizeSubject(options.Subject),
            options.PublicKey.Trim(),
            options.PrivateKey.Trim());
        var payload = JsonSerializer.Serialize(message, jsonOptions);

        var sendOptions = new Dictionary<string, object>
        {
            ["vapidDetails"] = vapidDetails,
            ["TTL"] = timeToLiveSeconds,
        };

        var deliveredCount = 0;
        var failures = new List<string>();


        foreach (var device in devices)
        {
            var subscription = new PushSubscription(device.Endpoint, device.P256dh, device.Auth);

            try
            {
                await webPushClient.SendNotificationAsync(subscription, payload, sendOptions, cancellationToken);
                deliveredCount++;
            }
            catch (WebPushException exception) when (exception.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
            {
                // Thiết bị không còn nhận thông báo nữa
                db.PushDevices.Remove(device);
                failures.Add("Thiết bị đã hủy đăng ký nhận thông báo (đã gỡ khỏi danh sách).");
            }
            catch (WebPushException exception)
            {
                // Dịch vụ push từ chối: 401/403 thường là khóa VAPID sai hoặc đã đổi khóa
                var reason = $"Dịch vụ push trả lỗi {(int)exception.StatusCode} {exception.StatusCode}";
                logger.LogWarning(exception, "{Reason} cho thiết bị {DeviceId}", reason, device.Id);
                failures.Add(reason);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                // Thường là cấu hình sai (Subject không phải "mailto:...", khóa sai định dạng) hoặc lỗi mạng
                logger.LogWarning(exception, "Gửi thông báo tới thiết bị {DeviceId} thất bại", device.Id);
                failures.Add($"{exception.GetType().Name}: {exception.Message}");
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        return new PushSendResult(deliveredCount, failures);
    }
}
