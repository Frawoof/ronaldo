namespace Ronaldo.Api.Services.Realtime;

public static class RealtimeSetup
{
    public static IServiceCollection AddAppRealtime(this IServiceCollection services)
    {
        services.AddSingleton<ChangeNotifier>();

        return services;
    }


    /// <summary>Báo thiết bị khác tải lại sau mỗi lần ghi dữ liệu thành công trong nhóm endpoint này.</summary>
    public static RouteGroupBuilder NotifyChanges(this RouteGroupBuilder group, string changeType)
    {
        group.AddEndpointFilter(new NotifyChangesFilter(changeType));

        return group;
    }
}
