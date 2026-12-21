using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using System.Threading.Channels;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Services.Realtime;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// GET /api/events: kết nối giữ mở (Server-Sent Events). Server đẩy "changed" mỗi khi
/// dữ liệu của người dùng đổi ở thiết bị khác. Trình duyệt tự kết nối lại khi rớt mạng.
/// </summary>
public static class EventEndpoints
{
    /// <summary>
    /// Gửi "ping" định kỳ để proxy của Render không cắt kết nối vì tưởng nó bị treo.
    /// </summary>
    private static readonly TimeSpan heartbeatInterval = TimeSpan.FromSeconds(25);


    public static void MapEventEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/events", StreamEvents);
    }


    private static IResult StreamEvents(
        ICurrentUser currentUser,
        ChangeNotifier notifier,
        HttpContext httpContext)
    {
        var userId = currentUser.UserId;

        // Đăng ký nghe NGAY khi nhận request, trước khi gửi phản hồi về,
        // để thay đổi xảy ra trong lúc đang mở kết nối không bị lọt mất
        var (listenerId, reader) = notifier.Subscribe(userId);

        httpContext.Response.OnCompleted(() =>
        {
            notifier.Unsubscribe(userId, listenerId);
            return Task.CompletedTask;
        });

        var events = ReadEvents(reader, httpContext.RequestAborted);

        return TypedResults.ServerSentEvents(events);
    }


    private static async IAsyncEnumerable<SseItem<string>> ReadEvents(
        ChannelReader<string> reader,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        // Gửi ngay một sự kiện để trình duyệt biết đã kết nối (không phải đợi tới lần ping đầu).
        // Mỗi lần kết nối lại sau khi rớt mạng, app nhận "ready" sẽ tải lại dữ liệu cho chắc.
        yield return new SseItem<string>("", "ready");

        while (!cancellationToken.IsCancellationRequested)
        {
            using var heartbeatTimeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            heartbeatTimeout.CancelAfter(heartbeatInterval);

            string? changeType = null;

            try
            {
                changeType = await reader.ReadAsync(heartbeatTimeout.Token);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                // Hết 25 giây không có gì thay đổi → gửi ping
            }

            yield return changeType is null
                ? new SseItem<string>("", "ping")
                : new SseItem<string>(changeType, "changed");
        }
    }
}
