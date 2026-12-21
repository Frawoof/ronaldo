using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// Bật / tắt thông báo đẩy cho từng thiết bị.
/// </summary>
public static class PushEndpoints
{
    public static RouteGroupBuilder MapPushEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/push");

        group.MapGet("/public-key", GetPublicKey);
        group.MapPost("/subscriptions", Subscribe);
        group.MapPost("/subscriptions/remove", Unsubscribe);
        group.MapPost("/test", SendTestNotification);
        group.MapPost("/test-digest", SendTestDigest);

        return group;
    }


    /// <summary>
    /// Khóa công khai để trình duyệt đăng ký nhận push. 404 = server chưa bật tính năng này.
    /// </summary>
    private static IResult GetPublicKey(IOptions<PushOptions> pushOptions)
    {
        var options = pushOptions.Value;

        return options.IsConfigured
            ? Results.Ok(new { publicKey = options.PublicKey })
            : Results.NotFound();
    }


    private static async Task<IResult> Subscribe(PushSubscriptionRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = PushSubscriptionRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        // Cùng một trình duyệt có thể đã đăng ký dưới tài khoản khác (đăng xuất rồi đăng nhập tài khoản mới).
        // Có được endpoint nghĩa là đang cầm đúng trình duyệt đó, nên chuyển thiết bị sang tài khoản hiện tại.
        var device = await db.PushDevices
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(d => d.Endpoint == request.Endpoint);

        if (device is null)
        {
            device = new PushDevice { Endpoint = request.Endpoint };
            db.PushDevices.Add(device);
        }

        device.UserId = currentUser.UserId;
        device.P256dh = request.Keys.P256dh;
        device.Auth = request.Keys.Auth;

        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    /// <summary>
    /// Chỉ gỡ được thiết bị của chính mình (db.PushDevices đã lọc theo user).
    /// </summary>
    private static async Task<IResult> Unsubscribe(UnsubscribeRequest request, AppDbContext db)
    {
        await db.PushDevices
            .Where(d => d.Endpoint == request.Endpoint)
            .ExecuteDeleteAsync();

        return Results.NoContent();
    }


    private static async Task<IResult> SendTestNotification(
        AppDbContext db,
        ICurrentUser currentUser,
        IPushNotificationSender pushSender)
    {
        var message = new PushMessage(
            Title: "🔔 Thông báo hoạt động rồi!",
            Body: "Ronaldo sẽ nhắc bạn trước mỗi deadline.",
            Tag: "test");

        var result = await pushSender.SendToUserAsync(db, currentUser.UserId, message);

        return Results.Ok(new { deliveredCount = result.DeliveredCount, failures = result.Failures });
    }


    /// <summary>Gửi ngay bản tóm tắt (giống bản tự động hằng ngày) để xem thử.</summary>
    private static async Task<IResult> SendTestDigest(
        AppDbContext db,
        ICurrentUser currentUser,
        IPushNotificationSender pushSender)
    {
        var user = await db.Users.SingleAsync(u => u.Id == currentUser.UserId);
        var timeZone = ReminderService.FindTimeZone(user.TimeZoneId);

        var message = await DigestBuilder.BuildAsync(db, user.Id, timeZone, DateTime.UtcNow);
        var result = await pushSender.SendToUserAsync(db, user.Id, message);

        return Results.Ok(new { deliveredCount = result.DeliveredCount, failures = result.Failures });
    }
}
