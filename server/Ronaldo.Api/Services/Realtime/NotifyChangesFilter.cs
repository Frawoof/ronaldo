using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Services.Realtime;

/// <summary>
/// Gắn vào nhóm endpoint: sau mỗi request ghi dữ liệu thành công (POST/PUT/DELETE trả 2xx):
/// - báo cho các thiết bị khác của cùng người dùng tải lại dữ liệu
/// - nếu là deadline đang chia sẻ: báo cả những người được chia sẻ tải lại danh sách "được chia sẻ"
/// Nhờ vậy không phải nhớ gọi thông báo trong từng endpoint.
/// </summary>
public class NotifyChangesFilter(string changeType) : IEndpointFilter
{
    public const string sharedChangeType = "shared";


    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var result = await next(context);

        var httpContext = context.HttpContext;
        var isWriteRequest = !HttpMethods.IsGet(httpContext.Request.Method);
        var isSuccess = result is IStatusCodeHttpResult { StatusCode: >= 200 and < 300 };

        if (!isWriteRequest || !isSuccess)
        {
            return result;
        }


        var services = httpContext.RequestServices;
        var currentUser = services.GetRequiredService<ICurrentUser>();
        var notifier = services.GetRequiredService<ChangeNotifier>();

        notifier.NotifyUser(currentUser.UserId, changeType);

        if (changeType == "deadlines")
        {
            foreach (var shareeId in await FindAffectedShareesAsync(httpContext, services))
            {
                notifier.NotifyUser(shareeId, sharedChangeType);
            }
        }

        return result;
    }


    /// <summary>
    /// Những người được chia sẻ deadline trong đường dẫn (route "id"),
    /// cộng người vừa bị gỡ khỏi danh sách chia sẻ (route "userId").
    /// </summary>
    private static async Task<HashSet<Guid>> FindAffectedShareesAsync(HttpContext httpContext, IServiceProvider services)
    {
        var routeValues = httpContext.Request.RouteValues;
        var affected = new HashSet<Guid>();

        if (Guid.TryParse(routeValues["userId"]?.ToString(), out var removedUserId))
        {
            affected.Add(removedUserId);
        }

        if (Guid.TryParse(routeValues["id"]?.ToString(), out var deadlineId))
        {
            // db.DeadlineShares đã lọc theo chủ deadline = người đang đăng nhập
            var db = services.GetRequiredService<AppDbContext>();

            var shareeIds = await db.DeadlineShares
                .Where(share => share.DeadlineId == deadlineId)
                .Select(share => share.SharedWithUserId)
                .ToListAsync();

            affected.UnionWith(shareeIds);
        }

        return affected;
    }
}
