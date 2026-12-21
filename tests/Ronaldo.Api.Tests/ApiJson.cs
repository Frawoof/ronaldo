using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ronaldo.Api.Tests;

/// <summary>
/// Đọc/ghi JSON giống server: enum dạng chữ ("high", "weekly").
/// </summary>
public static class ApiJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };
}
