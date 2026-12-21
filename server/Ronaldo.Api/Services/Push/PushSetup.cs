using WebPush;

namespace Ronaldo.Api.Services.Push;

public static class PushSetup
{
    public static IServiceCollection AddAppPushNotifications(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<PushOptions>(configuration.GetSection(PushOptions.sectionName));

        services.AddSingleton<WebPushClient>();
        services.AddSingleton<IPushNotificationSender, PushNotificationSender>();

        // Đăng ký dạng singleton để test lấy ra gọi RunOnceAsync, đồng thời chạy ngầm
        services.AddSingleton<ReminderService>();
        services.AddHostedService(serviceProvider => serviceProvider.GetRequiredService<ReminderService>());

        return services;
    }
}
