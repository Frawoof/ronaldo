using Ronaldo.Api.Models;

namespace Ronaldo.Api.Services;

/// <summary>
/// Tính hạn chót của kỳ tiếp theo cho deadline lặp lại.
/// </summary>
public static class RecurrenceCalculator
{
    /// <summary>
    /// Cộng thêm 1 ngày / 1 tuần / 1 tháng cho tới khi hạn mới nằm ở tương lai.
    /// Ví dụ: bài tập thứ Hai hằng tuần, lỡ 3 tuần mới đánh dấu xong
    /// → kỳ tiếp theo là thứ Hai sắp tới, không phải thứ Hai đã qua.
    /// </summary>
    public static DateTime GetNextDueAt(DateTime currentDueAt, DeadlineRecurrence recurrence, DateTime now)
    {
        if (recurrence == DeadlineRecurrence.None)
        {
            throw new ArgumentException("Deadline không lặp lại.", nameof(recurrence));
        }

        var nextDueAt = AddOnePeriod(currentDueAt, recurrence);

        while (nextDueAt <= now)
        {
            nextDueAt = AddOnePeriod(nextDueAt, recurrence);
        }

        return nextDueAt;
    }


    private static DateTime AddOnePeriod(DateTime dueAt, DeadlineRecurrence recurrence)
    {
        return recurrence switch
        {
            DeadlineRecurrence.Daily => dueAt.AddDays(1),
            DeadlineRecurrence.Weekly => dueAt.AddDays(7),
            DeadlineRecurrence.Monthly => dueAt.AddMonths(1),
            _ => throw new ArgumentOutOfRangeException(nameof(recurrence)),
        };
    }


    /// <summary>
    /// Tạo bản sao cho kỳ sau: giữ tên, ghi chú, tag, mốc nhắc...; checklist làm lại từ đầu.
    /// </summary>
    public static Deadline CreateNextOccurrence(Deadline completed, DateTime now)
    {
        return new Deadline
        {
            UserId = completed.UserId,
            Title = completed.Title,
            Note = completed.Note,
            Link = completed.Link,
            Priority = completed.Priority,
            Kind = completed.Kind,
            TagId = completed.TagId,
            Recurrence = completed.Recurrence,
            ReminderOffsetsMinutes = [.. completed.ReminderOffsetsMinutes],
            DueAt = GetNextDueAt(completed.DueAt, completed.Recurrence, now),

            Checklist = completed.Checklist
                .Select(item => new ChecklistItem { Title = item.Title, IsDone = false })
                .ToList(),
        };
    }
}
