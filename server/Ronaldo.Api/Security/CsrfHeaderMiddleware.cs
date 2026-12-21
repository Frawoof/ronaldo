namespace Ronaldo.Api.Security;

/// <summary>
/// Chống CSRF: mọi request ghi dữ liệu vào /api phải có header "X-Requested-With".
///
/// Vì sao đủ: trang web lạ muốn gửi header tự đặt sang domain của mình thì trình duyệt
/// bắt buộc hỏi trước (CORS preflight), mà app không bật CORS nên trình duyệt sẽ chặn.
/// Kết hợp cookie SameSite=Lax là hai lớp bảo vệ.
/// </summary>
public class CsrfHeaderMiddleware(RequestDelegate next)
{
    private const string headerName = "X-Requested-With";

    private static readonly string[] safeMethods = ["GET", "HEAD", "OPTIONS"];


    public async Task InvokeAsync(HttpContext context)
    {
        var isApiRequest = context.Request.Path.StartsWithSegments("/api");
        var isWriteRequest = !safeMethods.Contains(context.Request.Method);
        var hasHeader = context.Request.Headers.ContainsKey(headerName);

        if (isApiRequest && isWriteRequest && !hasHeader)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsync("Missing X-Requested-With header.");
            return;
        }

        await next(context);
    }
}
