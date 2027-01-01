namespace Ronaldo.Api.Models;

public enum HabitSchedule
{
    /// <summary>Theo thứ trong tuần; chọn đủ 7 thứ = hằng ngày.</summary>
    Weekdays,

    /// <summary>Mỗi N ngày, tính từ lần làm gần nhất.</summary>
    Interval,

    /// <summary>Theo số trên đồng hồ, ví dụ thay dầu mỗi 2000 km.</summary>
    Meter,
}


/// <summary>
/// Một việc lặp mãi trong mục Phong độ, ví dụ uống creatine hằng ngày, thay vỏ gối 2 ngày một lần.
/// Chuỗi không lưu ở đây mà tính từ các lần đã tick (client/src/utils/habits.ts).
/// </summary>
public class Habit
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    public string Name { get; set; } = "";

    /// <summary>Một emoji.</summary>
    public string Icon { get; set; } = "";

    /// <summary>Mã màu dạng "#rrggbb".</summary>
    public string Color { get; set; } = "#e8b931";

    public HabitSchedule Schedule { get; set; }

    /// <summary>Các thứ phải làm, 0 = Chủ nhật ... 6 = thứ Bảy. Chỉ dùng với lịch Weekdays.</summary>
    public List<int> Weekdays { get; set; } = [];

    /// <summary>Chỉ dùng với lịch Interval.</summary>
    public int IntervalDays { get; set; }

    /// <summary>Đồng hồ của việc theo số. Ba trường tiếp theo cũng chỉ dùng với lịch Meter.</summary>
    public Guid? MeterId { get; set; }

    /// <summary>Cứ bao nhiêu đơn vị thì làm một lần.</summary>
    public int EveryAmount { get; set; }

    /// <summary>Hoặc quá chừng này tháng thì cũng phải làm. Null = không tính theo tháng.</summary>
    public int? EveryMonths { get; set; }

    /// <summary>Số đồng hồ của lần làm gần nhất trước khi dùng app.</summary>
    public int StartValue { get; set; }

    /// <summary>Ngày đầu tiên phải làm. Với việc theo số: ngày làm gần nhất trước khi dùng app.</summary>
    public DateOnly StartDate { get; set; }

    /// <summary>Giờ nhắc, tính bằng phút từ 0 giờ theo giờ địa phương. Null = không nhắc.</summary>
    public int? ReminderMinutes { get; set; }

    /// <summary>Ngày gần nhất đã nhắc / đã nhắc thêm buổi tối, để mỗi loại chỉ gửi một lần mỗi ngày.</summary>
    public DateOnly? LastReminderDate { get; set; }

    public DateOnly? LastFollowUpDate { get; set; }

    /// <summary>Các khoảng tạm dừng. Những ngày này không tính vào chuỗi và không nhắc.</summary>
    public List<HabitPause> Pauses { get; set; } = [];

    public List<HabitCheck> Checks { get; set; } = [];

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}


/// <summary>Khoảng tạm dừng: từ From tới trước ResumedOn. ResumedOn = null là đang dừng.</summary>
public class HabitPause
{
    public DateOnly From { get; set; }

    public DateOnly? ResumedOn { get; set; }
}


/// <summary>Một ngày đã tick.</summary>
public class HabitCheck
{
    public Guid HabitId { get; set; }

    public DateOnly Date { get; set; }

    /// <summary>Số đồng hồ lúc làm, chỉ có với việc theo số.</summary>
    public int? Value { get; set; }
}
