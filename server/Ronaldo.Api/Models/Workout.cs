namespace Ronaldo.Api.Models;

/// <summary>Lịch tập của một người, mỗi người một lịch. Các buổi tập nằm ở bảng Workouts.</summary>
public class WorkoutPlan
{
    public Guid UserId { get; set; }

    /// <summary>
    /// Các lịch đã dùng, cũ trước mới sau. Đổi lịch thì thêm vào cuối chứ không sửa cái cũ,
    /// để chuỗi của những ngày đã qua không bị tính lại.
    /// </summary>
    public List<WorkoutPhase> Phases { get; set; } = [];

    /// <summary>Ngày phải tập nhưng xin nghỉ: không cộng chuỗi, cũng không đứt.</summary>
    public List<DateOnly> SkippedDates { get; set; } = [];

    public List<HabitPause> Pauses { get; set; } = [];

    /// <summary>Giờ nhắc, tính bằng phút từ 0 giờ. Null = không nhắc.</summary>
    public int? ReminderMinutes { get; set; }

    public DateOnly? LastReminderDate { get; set; }

    public DateOnly? LastFollowUpDate { get; set; }
}


/// <summary>Một lịch, áp dụng từ ngày From.</summary>
public class WorkoutPhase
{
    public DateOnly From { get; set; }

    /// <summary>Tập theo thứ cố định (0 = Chủ nhật). Rỗng = theo chu kỳ tập / nghỉ bên dưới.</summary>
    public List<int> Weekdays { get; set; } = [];

    /// <summary>Tập mấy ngày rồi nghỉ mấy ngày.</summary>
    public int TrainDays { get; set; }

    public int RestDays { get; set; }

    /// <summary>Một ngày là "ngày tập thứ nhất" của chu kỳ.</summary>
    public DateOnly CycleStart { get; set; }

    /// <summary>Sinh ra do xin nghỉ một hôm nên cả chu kỳ lùi một ngày; bỏ xin nghỉ thì xóa đi.</summary>
    public bool IsShift { get; set; }
}


/// <summary>Một buổi tập, ví dụ "Ngực - vai". Các buổi xoay vòng theo SortOrder.</summary>
public class Workout
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    public string Name { get; set; } = "";

    public int SortOrder { get; set; }

    public List<WorkoutExercise> Exercises { get; set; } = [];
}


public class WorkoutExercise
{
    public string Name { get; set; } = "";

    public int Sets { get; set; }

    /// <summary>Số lần mỗi hiệp dự định, dạng chữ để ghi được "8-12".</summary>
    public string Reps { get; set; } = "";
}


/// <summary>Một buổi đã tập, mỗi ngày một buổi. Chép lại tên buổi và tên bài, nên sửa lịch không làm đổi lịch sử.</summary>
public class WorkoutSession
{
    public Guid UserId { get; set; }

    public DateOnly Date { get; set; }

    public Guid? WorkoutId { get; set; }

    public string WorkoutName { get; set; } = "";

    public string Note { get; set; } = "";

    public List<SessionExercise> Exercises { get; set; } = [];
}


public class SessionExercise
{
    public string Name { get; set; } = "";

    public List<SessionSet> Sets { get; set; } = [];
}


public class SessionSet
{
    /// <summary>Mức tạ (kg). Null = không dùng tạ.</summary>
    public decimal? Weight { get; set; }

    public int? Reps { get; set; }
}
