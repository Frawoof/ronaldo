namespace Ronaldo.Api.Services.Push;

public enum HabitReminderKind
{
    None,

    /// <summary>Lời nhắc đúng giờ đã chọn.</summary>
    Reminder,

    /// <summary>Tối rồi mà vẫn chưa tick.</summary>
    FollowUp,
}


/// <summary>
/// Lúc này cần gửi lời nhắc nào cho một việc đang tới hạn. Mọi giờ tính bằng phút từ 0 giờ, theo giờ địa phương.
/// </summary>
public static class HabitReminderPlanner
{
    private const int followUpMinutes = 20 * 60 + 30;

    /// <summary>Nhắc thêm phải cách lời nhắc đầu ít nhất 2 giờ, và không muộn hơn 22:30.</summary>
    private const int minFollowUpGap = 2 * 60;

    private const int latestFollowUpMinutes = 22 * 60 + 30;

    /// <summary>Server ngủ dậy muộn thì vẫn gửi bù trong khoảng này.</summary>
    private const int allowedLateness = 3 * 60;


    /// <summary>Việc theo số không gấp từng ngày: nhắc cách nhau ít nhất chừng này ngày.</summary>
    private const int meterReminderGapDays = 3;


    /// <summary>Đang trong giờ nhắc, và lần nhắc trước đã đủ lâu.</summary>
    public static bool CanRemindMeter(int reminderMinutes, int nowMinutes, DateOnly today, DateOnly? lastDate, int gapDays = meterReminderGapDays)
    {
        return nowMinutes >= reminderMinutes
            && nowMinutes < reminderMinutes + allowedLateness
            && (lastDate is null || today.DayNumber - lastDate.Value.DayNumber >= gapDays);
    }


    public static HabitReminderKind Decide(
        int reminderMinutes, int nowMinutes, DateOnly today, DateOnly? lastReminderDate, DateOnly? lastFollowUpDate)
    {
        var followUpAt = Math.Max(followUpMinutes, reminderMinutes + minFollowUpGap);

        if (followUpAt <= latestFollowUpMinutes
            && lastFollowUpDate != today
            && nowMinutes >= followUpAt && nowMinutes < followUpAt + allowedLateness)
        {
            return HabitReminderKind.FollowUp;
        }

        return lastReminderDate != today && nowMinutes >= reminderMinutes && nowMinutes < reminderMinutes + allowedLateness
            ? HabitReminderKind.Reminder
            : HabitReminderKind.None;
    }
}
