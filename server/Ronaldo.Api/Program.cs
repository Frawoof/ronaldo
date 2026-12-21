using Microsoft.AspNetCore.HttpOverrides;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Data;
using Ronaldo.Api.Endpoints;
using Ronaldo.Api.Security;
using Ronaldo.Api.Services;

var builder = WebApplication.CreateBuilder(args);


// ---------- Đăng ký service ----------

builder.Services.AddAppDatabase(builder.Configuration);
builder.Services.AddAppAuthentication(builder.Configuration, builder.Environment);
builder.Services.AddAppRateLimiting();
builder.Services.AddProblemDetails();
builder.Services.AddHostedService<TrashCleanupService>();

// Render đứng trước app như một proxy: tin header X-Forwarded-* để app biết request là HTTPS
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});


var app = builder.Build();

await app.ApplyMigrationsAsync();


// ---------- Pipeline xử lý request (thứ tự quan trọng) ----------

app.UseForwardedHeaders();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler();
    app.UseHsts();
}

app.UseMiddleware<SecurityHeadersMiddleware>();

// File tĩnh của React (wwwroot) phục vụ trước, không cần đăng nhập
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.UseMiddleware<CsrfHeaderMiddleware>();


// ---------- Endpoint ----------

app.MapGet("/health", () => Results.Ok("ok")).AllowAnonymous();

app.MapAuthEndpoints();
app.MapDeadlineEndpoints();

// Gọi sai đường dẫn API thì trả 404, không trả nhầm trang index.html
app.MapFallback("/api/{**path}", () => Results.NotFound());

// Mọi đường dẫn khác trả về index.html để React tự xử lý
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();
