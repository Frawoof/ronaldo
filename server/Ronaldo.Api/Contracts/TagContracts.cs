using System.Text.RegularExpressions;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

public record SaveTagRequest(string Name, string Color);


public record TagResponse(Guid Id, string Name, string Color, List<GradeItem> Grades, decimal? TargetScore)
{
    public static TagResponse FromEntity(Tag tag) => new(tag.Id, tag.Name, tag.Color, tag.Grades, tag.TargetScore);
}


public static partial class SaveTagRequestValidator
{
    /// <summary>Bằng độ dài cột Name trong bảng Tags (xem AppDbContext).</summary>
    public const int maxNameLength = 100;


    public static Dictionary<string, string[]> Validate(SaveTagRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        var name = request.Name?.Trim() ?? "";

        if (name.Length == 0 || name.Length > maxNameLength)
        {
            errors["name"] = [$"Tên tag cần từ 1 đến {maxNameLength} ký tự."];
        }

        if (request.Color is null || !HexColorPattern().IsMatch(request.Color))
        {
            errors["color"] = ["Màu phải có dạng #rrggbb."];
        }

        return errors;
    }


    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColorPattern();
}
