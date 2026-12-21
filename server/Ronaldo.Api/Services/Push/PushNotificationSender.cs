using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Ronaldo.Api.Data;
using WebPush;

namespace Ronaldo.Api.Services.Push;

public interface IPushNotificationSender
{
    bool IsConfigured { get; }

    /// <summary>Gửi tới mọi thiết bị đã bật thông báo của người dùng. Trả về số thiết bị nhận được.</summary>
    Task<int> SendToUserAsync(AppDbContext db, Guid userId, PushMessage message, CancellationToken cancellationToken = default);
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


    public async Task<int> SendToUserAsync(
        AppDbContext db,
        Guid userId,
        PushMessage message,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            return 0;
        }

        // Có thể chạy từ service ngầm (không có người đăng nhập) nên lọc user bằng tay
        var devices = await db.PushDevices
            .IgnoreQueryFilters()
            .Where(device => device.UserId == userId)
            .ToListAsync(cancellationToken);

        var vapidDetails = new VapidDetails(options.Subject, options.PublicKey, options.PrivateKey);
        var payload = JsonSerializer.Serialize(message, jsonOptions);

        var sendOptions = new Dictionary<string, object>
        {
            ["vapidDetails"] = vapidDetails,
            ["TTL"] = timeToLiveSeconds,
        };

        var deliveredCount = 0;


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
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                // Lỗi tạm thời của dịch vụ push: ghi log, lần sau thử lại
                logger.LogWarning(exception, "Gửi thông báo tới thiết bị {DeviceId} thất bại", device.Id);
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        return deliveredCount;
    }
}
