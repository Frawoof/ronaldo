using Ronaldo.Api.Auth;

namespace Ronaldo.Api.Services.Realtime;

/// <summary>
/// Gắn vào nhóm endpoint: sau mỗi request ghi dữ liệu thành công (POST/PUT/DELETE trả 2xx),
/// báo cho các thiết bị khác của cùng người dùng tải lại dữ liệu.
/// Nhờ vậy không phải nhớ gọi thông báo trong từng endpoint.
/// </summary>
public class NotifyChangesFilter(string changeType) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var result = await next(context);

        var httpContext = context.HttpContext;
        var isWriteRequest = !HttpMethods.IsGet(httpContext.Request.Method);
        var isSuccess = result is IStatusCodeHttpResult { StatusCode: >= 200 and < 300 };

        if (isWriteRequest && isSuccess)
        {
            var currentUser = httpContext.RequestServices.GetRequiredService<ICurrentUser>();
            var notifier = httpContext.RequestServices.GetRequiredService<ChangeNotifier>();

            notifier.NotifyUser(currentUser.UserId, changeType);
        }

        return result;
    }
}
