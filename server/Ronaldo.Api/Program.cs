using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.HttpOverrides;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Data;
using Ronaldo.Api.Endpoints;
using Ronaldo.Api.Security;
using Ronaldo.Api.Services;
using Ronaldo.Api.Services.Push;
using Ronaldo.Api.Services.Realtime;

var builder = WebApplication.CreateBuilder(args);


// ---------- Đăng ký service ----------

builder.Services.AddAppDatabase(builder.Configuration);
builder.Services.AddAppAuthentication(builder.Configuration, builder.Environment);
builder.Services.AddAppRateLimiting();
builder.Services.AddProblemDetails();
builder.Services.AddHostedService<TrashCleanupService>();
builder.Services.AddAppPushNotifications(builder.Configuration);
builder.Services.AddAppRealtime();

// Enum gửi/nhận dạng chữ: "high" thay vì số 2, dễ đọc khi debug
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
});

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
app.MapDeadlineEndpoints().NotifyChanges("deadlines");
app.MapTagEndpoints().NotifyChanges("tags");
app.MapNoteEndpoints().NotifyChanges("notes");
app.MapNoteFileEndpoints().NotifyChanges("notes");
app.MapHabitEndpoints().NotifyChanges("habits");
app.MapMeterEndpoints().NotifyChanges("habits");
app.MapWorkoutEndpoints().NotifyChanges("workouts");
app.MapShareEndpoints().NotifyChanges("deadlines");
app.MapSharedWithMeEndpoints();
app.MapSettingsEndpoints();
app.MapPushEndpoints();
app.MapEventEndpoints();

// Gọi sai đường dẫn API thì trả 404, không trả nhầm trang index.html
app.MapFallback("/api/{**path}", () => Results.NotFound());

// Mọi đường dẫn khác trả về index.html để React tự xử lý
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();
