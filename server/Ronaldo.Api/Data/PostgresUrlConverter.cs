using Microsoft.AspNetCore.WebUtilities;
using Npgsql;

namespace Ronaldo.Api.Data;

/// <summary>
/// Neon (và nhiều dịch vụ khác) đưa chuỗi kết nối dạng URL:
///   postgresql://user:password@host/dbname?sslmode=require&amp;channel_binding=require
/// Npgsql chỉ hiểu dạng "Host=...;Username=...;". Lớp này đổi URL sang dạng đó.
/// Chuỗi đã ở dạng Npgsql thì giữ nguyên.
/// </summary>
public static class PostgresUrlConverter
{
    private static readonly string[] urlPrefixes = ["postgresql://", "postgres://"];

    private const int defaultPort = 5432;


    public static string ToNpgsqlConnectionString(string connectionString)
    {
        var trimmed = connectionString.Trim();
        var isUrl = urlPrefixes.Any(prefix => trimmed.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));

        if (!isUrl)
        {
            return trimmed;
        }


        var uri = new Uri(trimmed);
        var userInfoParts = uri.UserInfo.Split(':', 2);

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : defaultPort,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(userInfoParts[0]),
            Password = userInfoParts.Length > 1 ? Uri.UnescapeDataString(userInfoParts[1]) : null,
        };


        // Đọc các tùy chọn sau dấu "?"
        var queryOptions = QueryHelpers.ParseQuery(uri.Query);

        if (queryOptions.TryGetValue("sslmode", out var sslModeValue)
            && TryParseEnum<SslMode>(sslModeValue.ToString(), out var sslMode))
        {
            builder.SslMode = sslMode;
        }

        if (queryOptions.TryGetValue("channel_binding", out var channelBindingValue)
            && TryParseEnum<ChannelBinding>(channelBindingValue.ToString(), out var channelBinding))
        {
            builder.ChannelBinding = channelBinding;
        }

        return builder.ConnectionString;
    }


    /// <summary>"verify-full" → VerifyFull, "require" → Require...</summary>
    private static bool TryParseEnum<TEnum>(string value, out TEnum result) where TEnum : struct, Enum
    {
        var normalizedValue = value.Replace("-", "").Replace("_", "");

        return Enum.TryParse(normalizedValue, ignoreCase: true, out result);
    }
}
