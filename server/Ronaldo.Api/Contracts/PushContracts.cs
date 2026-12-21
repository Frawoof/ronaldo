namespace Ronaldo.Api.Contracts;

/// <summary>
/// Đúng cấu trúc PushSubscription.toJSON() của trình duyệt:
/// { endpoint, keys: { p256dh, auth } }
/// </summary>
public record PushSubscriptionRequest(string Endpoint, PushSubscriptionKeys Keys);


public record PushSubscriptionKeys(string P256dh, string Auth);


public record UnsubscribeRequest(string Endpoint);


public static class PushSubscriptionRequestValidator
{
    public static Dictionary<string, string[]> Validate(PushSubscriptionRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        var isValidEndpoint = Uri.TryCreate(request.Endpoint, UriKind.Absolute, out var uri)
            && uri.Scheme == Uri.UriSchemeHttps
            && request.Endpoint.Length <= 2000;

        if (!isValidEndpoint)
        {
            errors["endpoint"] = ["Endpoint không hợp lệ."];
        }

        if (string.IsNullOrWhiteSpace(request.Keys?.P256dh) || string.IsNullOrWhiteSpace(request.Keys?.Auth)
            || request.Keys.P256dh.Length > 200 || request.Keys.Auth.Length > 100)
        {
            errors["keys"] = ["Thiếu khóa mã hóa của trình duyệt."];
        }

        return errors;
    }
}
