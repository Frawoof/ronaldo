namespace Ronaldo.Api.Models;

/// <summary>
/// Thông tin một file đính kèm của note. Nội dung nằm ở bảng riêng (NoteFileContent),
/// nhờ vậy tải danh sách note không bao giờ kéo theo nội dung file.
/// </summary>
public class NoteFile
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    public Guid NoteId { get; set; }

    /// <summary>Tên file gốc, ví dụ "Đề cương.docx".</summary>
    public string Name { get; set; } = "";

    public int SizeBytes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public NoteFileContent? Content { get; set; }
}


/// <summary>Nội dung của một file đính kèm.</summary>
public class NoteFileContent
{
    public Guid FileId { get; set; }

    public byte[] Bytes { get; set; } = [];

    public NoteFile? File { get; set; }
}
