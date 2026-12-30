using Ronaldo.Api.Models;

namespace Ronaldo.Api.Contracts;

public record NoteFileResponse(Guid Id, string Name, int SizeBytes)
{
    public static NoteFileResponse FromEntity(NoteFile file) => new(file.Id, file.Name, file.SizeBytes);
}


/// <summary>
/// Các giới hạn của file đính kèm. File nằm trong database (Neon miễn phí chỉ có 0.5GB cho tất cả),
/// nên phải chặn trước khi đầy: database đầy thì cả app không lưu được gì nữa.
/// </summary>
public static class NoteFileRules
{
    private const int megabyte = 1024 * 1024;

    public const int maxFileBytes = 10 * megabyte;

    public const int maxFilesPerNote = 10;

    public const int maxNameLength = 200;

    public const long maxBytesPerUser = 100L * megabyte;

    /// <summary>Tổng của mọi người dùng.</summary>
    public const long maxBytesInTotal = 300L * megabyte;


    /// <summary>
    /// Chỉ nhận các loại này. Không có .html hay .svg vì trình duyệt có thể chạy mã bên trong.
    /// Danh sách bên client: utils/noteFiles.ts.
    /// </summary>
    private static readonly Dictionary<string, string> contentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xls"] = "application/vnd.ms-excel",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".ppt"] = "application/vnd.ms-powerpoint",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        [".pdf"] = "application/pdf",
        [".txt"] = "text/plain",
        [".csv"] = "text/csv",
        [".zip"] = "application/zip",
        [".rar"] = "application/vnd.rar",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png",
        [".gif"] = "image/gif",
        [".webp"] = "image/webp",
        [".heic"] = "image/heic",
    };


    /// <summary>Null = loại file không được nhận.</summary>
    public static string? FindContentType(string fileName) => contentTypes.GetValueOrDefault(Path.GetExtension(fileName));


    /// <summary>Bỏ đường dẫn và ký tự điều khiển; tên quá dài thì cắt phần giữa, giữ đuôi file.</summary>
    public static string CleanName(string? rawName)
    {
        var lastPart = (rawName ?? "").Split('/', '\\')[^1];
        var name = new string(lastPart.Where(character => !char.IsControl(character)).ToArray()).Trim();

        if (name.Length <= maxNameLength)
        {
            return name;
        }

        var extension = Path.GetExtension(name);

        return extension.Length > 10 ? name[..maxNameLength] : name[..(maxNameLength - extension.Length)] + extension;
    }
}
