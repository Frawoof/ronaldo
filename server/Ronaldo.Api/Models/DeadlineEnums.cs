namespace Ronaldo.Api.Models;

/// <summary>Mức ưu tiên. Lưu dạng số nên không đổi thứ tự các giá trị.</summary>
public enum DeadlinePriority
{
    Low = 0,
    Normal = 1,
    High = 2,
}


/// <summary>Lặp lại: đánh dấu xong thì app tự tạo deadline kỳ sau.</summary>
public enum DeadlineRecurrence
{
    None = 0,
    Weekly = 1,
    Monthly = 2,
    Daily = 3,
}


/// <summary>Loại deadline: bài phải nộp (bài tập, báo cáo, bài nhóm...) hoặc lịch kiểm tra / thi.</summary>
public enum DeadlineKind
{
    Assignment = 0,
    Exam = 1,
}
