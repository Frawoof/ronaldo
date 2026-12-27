namespace Ronaldo.Api.Contracts;

public record GradeItemRequest(Guid? Id, string? Name, decimal Weight, decimal? Score);


/// <summary>Cả bảng điểm của một môn; danh sách rỗng = xóa bảng điểm.</summary>
public record SaveGradesRequest(List<GradeItemRequest>? Grades, decimal? TargetScore = null);


public static class SaveGradesRequestValidator
{
    private const int maxItems = 20;

    private const int maxNameLength = 60;

    private const decimal maxScore = 10;


    public static Dictionary<string, string[]> Validate(SaveGradesRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        var grades = request.Grades ?? [];

        if (grades.Count > maxItems)
        {
            errors["grades"] = [$"Tối đa {maxItems} cột điểm."];
        }
        else if (grades.Any(item => string.IsNullOrWhiteSpace(item.Name) || item.Name.Trim().Length > maxNameLength))
        {
            errors["grades"] = [$"Mỗi cột điểm cần có tên, tối đa {maxNameLength} ký tự."];
        }
        else if (grades.Any(item => item.Weight is <= 0 or > 100))
        {
            // Tổng chưa đủ 100% thì vẫn cho lưu: người dùng có thể chưa biết hết các cột
            errors["grades"] = ["Phần trăm phải lớn hơn 0 và không quá 100."];
        }
        else if (grades.Any(item => !IsValidScore(item.Score)))
        {
            errors["grades"] = [$"Điểm phải từ 0 đến {maxScore}."];
        }

        if (!IsValidScore(request.TargetScore))
        {
            errors["targetScore"] = [$"Điểm muốn đạt phải từ 0 đến {maxScore}."];
        }

        return errors;
    }


    private static bool IsValidScore(decimal? score) => score is null or (>= 0 and <= maxScore);
}
