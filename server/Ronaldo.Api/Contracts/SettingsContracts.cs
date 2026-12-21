namespace Ronaldo.Api.Contracts;

public record SettingsResponse(string TimeZoneId, bool DailyDigestEnabled, int DailyDigestHour);


public record SaveSettingsRequest(string TimeZoneId, bool DailyDigestEnabled, int DailyDigestHour);


public static class SaveSettingsRequestValidator
{
    public static Dictionary<string, string[]> Validate(SaveSettingsRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        if (string.IsNullOrWhiteSpace(request.TimeZoneId)
            || !TimeZoneInfo.TryFindSystemTimeZoneById(request.TimeZoneId, out _))
        {
            errors["timeZoneId"] = ["Múi giờ không hợp lệ."];
        }

        if (request.DailyDigestHour is < 0 or > 23)
        {
            errors["dailyDigestHour"] = ["Giờ gửi tóm tắt phải từ 0 đến 23."];
        }

        return errors;
    }
}
