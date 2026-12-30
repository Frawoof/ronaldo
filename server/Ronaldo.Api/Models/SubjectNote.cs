namespace Ronaldo.Api.Models;

/// <summary>
/// Một note của môn học (tag), ví dụ "Tính điểm: B × C". Mỗi môn có nhiều note nhỏ.
/// Khác với Deadline.Note: note này đi theo môn, không theo deadline nào.
/// </summary>
public class SubjectNote
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    /// <summary>Môn của note. Null = nhóm "Chung" (chưa chọn môn, hoặc tag của môn đã bị xóa).</summary>
    public Guid? TagId { get; set; }

    /// <summary>Tiêu đề (có thể trống nếu đã có nội dung).</summary>
    public string Title { get; set; } = "";

    public string Content { get; set; } = "";

    /// <summary>File đính kèm (chỉ thông tin, không có nội dung). Luôn được tải cùng note.</summary>
    public List<NoteFile> Files { get; set; } = [];

    /// <summary>Ghim lên đầu môn.</summary>
    public bool IsPinned { get; set; }

    /// <summary>Thứ tự khi người dùng tự kéo thả: số nhỏ đứng trước.</summary>
    public int SortOrder { get; set; }

    /// <summary>Có giá trị nghĩa là đang nằm trong thùng rác. Sau 30 ngày bị xóa hẳn.</summary>
    public DateTime? DeletedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Lần cuối sửa chữ hoặc đổi môn. Ghim và kéo thả không tính là sửa.</summary>
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
