namespace Ronaldo.Api.Security;

/// <summary>
/// Thêm các header bảo mật vào mọi response.
/// </summary>
public class SecurityHeadersMiddleware(RequestDelegate next)
{
    // CSP: chỉ cho chạy script/CSS của chính app; ảnh cho phép thêm ảnh đại diện Google.
    // "blob:" cho video / GIF / âm thanh người dùng tự chọn từ máy (đọc từ IndexedDB, không qua mạng)
    // "wasm-unsafe-eval": chỉ cho chạy WebAssembly (giải mã ảnh trong PDF), không cho eval() JavaScript.
    // "font-src data: blob:": phông chữ nhúng trong file PDF / Word
    private const string contentSecurityPolicy =
        "default-src 'self'; " +
        "script-src 'self' 'wasm-unsafe-eval'; " +
        "style-src 'self' 'unsafe-inline'; " +
        "font-src 'self' data: blob:; " +
        "img-src 'self' data: blob: https://lh3.googleusercontent.com; " +
        "media-src 'self' blob:; " +
        "connect-src 'self'; " +
        "frame-ancestors 'none'; " +
        "base-uri 'self'; " +
        "form-action 'self' https://accounts.google.com";


    public async Task InvokeAsync(HttpContext context)
    {
        var headers = context.Response.Headers;

        headers["Content-Security-Policy"] = contentSecurityPolicy;
        headers["X-Content-Type-Options"] = "nosniff";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";

        await next(context);
    }
}
