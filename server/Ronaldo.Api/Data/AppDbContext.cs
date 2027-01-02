using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUser currentUser)
    : DbContext(options), IDataProtectionKeyContext
{
    public DbSet<AppUser> Users => Set<AppUser>();

    public DbSet<Deadline> Deadlines => Set<Deadline>();

    public DbSet<Tag> Tags => Set<Tag>();

    public DbSet<SubjectNote> SubjectNotes => Set<SubjectNote>();

    public DbSet<NoteFile> NoteFiles => Set<NoteFile>();

    public DbSet<Habit> Habits => Set<Habit>();

    public DbSet<Meter> Meters => Set<Meter>();

    public DbSet<WorkoutPlan> WorkoutPlans => Set<WorkoutPlan>();

    public DbSet<Workout> Workouts => Set<Workout>();

    public DbSet<WorkoutSession> WorkoutSessions => Set<WorkoutSession>();

    public DbSet<PushDevice> PushDevices => Set<PushDevice>();

    public DbSet<ReminderLog> ReminderLogs => Set<ReminderLog>();

    public DbSet<DeadlineShare> DeadlineShares => Set<DeadlineShare>();

    /// <summary>
    /// Khóa mã hóa cookie. Lưu trong DB để Render khởi động lại
    /// thì người dùng không bị đăng xuất hết.
    /// </summary>
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    /// <summary>
    /// Đọc lại ở mỗi truy vấn (EF Core coi đây là tham số, không chốt giá trị lúc tạo model).
    /// </summary>
    private Guid currentUserId => currentUser.UserId;


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AppUser>(user =>
        {
            user.HasIndex(u => u.GoogleSubject).IsUnique();

            user.Property(u => u.GoogleSubject).HasMaxLength(255);
            user.Property(u => u.Email).HasMaxLength(320);
            user.Property(u => u.DisplayName).HasMaxLength(200);
            user.Property(u => u.SecurityStamp).HasMaxLength(64);
            user.Property(u => u.TimeZoneId).HasMaxLength(64);
        });


        modelBuilder.Entity<Deadline>(deadline =>
        {
            deadline.Property(d => d.Title).HasMaxLength(200);
            deadline.Property(d => d.Note).HasMaxLength(4000);
            deadline.Property(d => d.Link).HasMaxLength(2000);

            deadline.HasIndex(d => new { d.UserId, d.DueAt });

            deadline.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // Xóa tag thì deadline vẫn còn, chỉ mất tag
            deadline.HasOne<Tag>()
                .WithMany()
                .HasForeignKey(d => d.TagId)
                .OnDelete(DeleteBehavior.SetNull);

            // Checklist lưu thành một cột JSON, không cần bảng riêng
            deadline.OwnsMany(d => d.Checklist, checklist =>
            {
                checklist.ToJson();
            });

            // CHỐT BẢO MẬT: mọi truy vấn Deadlines tự lọc theo người đang đăng nhập.
            // Chỉ lọc theo user ở đây; lọc thùng rác thì viết ở từng truy vấn,
            // để không bao giờ phải dùng IgnoreQueryFilters() trong code xử lý request.
            deadline.HasQueryFilter(d => d.UserId == currentUserId);
        });


        modelBuilder.Entity<Tag>(tag =>
        {
            tag.Property(t => t.Name).HasMaxLength(100);
            tag.Property(t => t.Color).HasMaxLength(7);
            tag.Property(t => t.TargetScore).HasPrecision(4, 2);

            // Bảng điểm lưu thành một cột JSON, giống checklist của Deadline
            tag.OwnsMany(t => t.Grades, grades =>
            {
                grades.ToJson();
            });

            tag.HasIndex(t => new { t.UserId, t.Name }).IsUnique();

            tag.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(t => t.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            tag.HasQueryFilter(t => t.UserId == currentUserId);
        });


        modelBuilder.Entity<SubjectNote>(note =>
        {
            note.Property(n => n.Title).HasMaxLength(120);
            note.Property(n => n.Content).HasMaxLength(8000);

            note.HasIndex(n => new { n.UserId, n.TagId });

            note.Navigation(n => n.Files).AutoInclude();

            note.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(n => n.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // Xóa tag thì note vẫn còn, chuyển sang nhóm "Chung" (TagId = null)
            note.HasOne<Tag>()
                .WithMany()
                .HasForeignKey(n => n.TagId)
                .OnDelete(DeleteBehavior.SetNull);

            // CHỐT BẢO MẬT: giống Deadlines
            note.HasQueryFilter(n => n.UserId == currentUserId);
        });


        modelBuilder.Entity<NoteFile>(file =>
        {
            file.Property(f => f.Name).HasMaxLength(200);

            file.HasIndex(f => f.UserId);

            file.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(f => f.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // Xóa hẳn note thì file cũng mất; note còn trong thùng rác thì file còn
            file.HasOne<SubjectNote>()
                .WithMany(n => n.Files)
                .HasForeignKey(f => f.NoteId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            file.HasQueryFilter(f => f.UserId == currentUserId);
        });


        modelBuilder.Entity<NoteFileContent>(content =>
        {
            content.ToTable("NoteFileContents");
            content.HasKey(c => c.FileId);

            content.HasOne(c => c.File)
                .WithOne(f => f.Content)
                .HasForeignKey<NoteFileContent>(c => c.FileId)
                .OnDelete(DeleteBehavior.Cascade);

            content.HasQueryFilter(c => c.File!.UserId == currentUserId);
        });


        modelBuilder.Entity<Habit>(habit =>
        {
            habit.Property(h => h.Name).HasMaxLength(100);
            habit.Property(h => h.Icon).HasMaxLength(16);
            habit.Property(h => h.Color).HasMaxLength(7);

            habit.HasIndex(h => h.UserId);

            habit.OwnsMany(h => h.Pauses, pauses =>
            {
                pauses.ToJson();
            });

            habit.HasMany(h => h.Checks)
                .WithOne()
                .HasForeignKey(check => check.HabitId)
                .OnDelete(DeleteBehavior.Cascade);

            habit.Navigation(h => h.Checks).AutoInclude();

            habit.HasOne<Meter>()
                .WithMany()
                .HasForeignKey(h => h.MeterId)
                .OnDelete(DeleteBehavior.Cascade);

            habit.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(h => h.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines. Các lần tick không có DbSet riêng, chỉ đọc được qua việc của mình.
            habit.HasQueryFilter(h => h.UserId == currentUserId);
        });


        modelBuilder.Entity<Meter>(meter =>
        {
            meter.Property(m => m.Name).HasMaxLength(60);
            meter.Property(m => m.Unit).HasMaxLength(12);

            meter.HasIndex(m => m.UserId);

            meter.OwnsMany(m => m.Readings, readings =>
            {
                readings.ToJson();
            });

            meter.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(m => m.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            meter.HasQueryFilter(m => m.UserId == currentUserId);
        });


        modelBuilder.Entity<HabitCheck>(check =>
        {
            check.ToTable("HabitChecks");

            // Mỗi ngày một lần tick, database tự chặn trùng
            check.HasKey(c => new { c.HabitId, c.Date });
        });


        modelBuilder.Entity<WorkoutPlan>(plan =>
        {
            // Mỗi người đúng một lịch tập
            plan.HasKey(p => p.UserId);

            plan.OwnsMany(p => p.Phases, phases => phases.ToJson());
            plan.OwnsMany(p => p.Pauses, pauses => pauses.ToJson());

            plan.HasOne<AppUser>()
                .WithOne()
                .HasForeignKey<WorkoutPlan>(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            plan.HasQueryFilter(p => p.UserId == currentUserId);
        });


        modelBuilder.Entity<Workout>(workout =>
        {
            workout.Property(w => w.Name).HasMaxLength(60);
            workout.HasIndex(w => w.UserId);

            workout.OwnsMany(w => w.Exercises, exercises => exercises.ToJson());

            workout.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(w => w.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            workout.HasQueryFilter(w => w.UserId == currentUserId);
        });


        modelBuilder.Entity<WorkoutSession>(session =>
        {
            // Mỗi ngày một buổi
            session.HasKey(s => new { s.UserId, s.Date });

            session.Property(s => s.WorkoutName).HasMaxLength(60);
            session.Property(s => s.Note).HasMaxLength(1000);

            session.OwnsMany(s => s.Exercises, exercises =>
            {
                exercises.ToJson();
                exercises.OwnsMany(e => e.Sets);
            });

            session.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            session.HasQueryFilter(s => s.UserId == currentUserId);
        });


        modelBuilder.Entity<PushDevice>(device =>
        {
            device.Property(d => d.Endpoint).HasMaxLength(2000);
            device.Property(d => d.P256dh).HasMaxLength(200);
            device.Property(d => d.Auth).HasMaxLength(100);

            device.HasIndex(d => d.Endpoint).IsUnique();

            device.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // CHỐT BẢO MẬT: giống Deadlines
            device.HasQueryFilter(d => d.UserId == currentUserId);
        });


        modelBuilder.Entity<ReminderLog>(log =>
        {
            log.HasKey(l => new { l.DeadlineId, l.OffsetMinutes });

            log.HasOne(l => l.Deadline)
                .WithMany()
                .HasForeignKey(l => l.DeadlineId)
                .OnDelete(DeleteBehavior.Cascade);

            // Lọc theo chủ của deadline, đồng bộ với bộ lọc của Deadlines
            log.HasQueryFilter(l => l.Deadline!.UserId == currentUserId);
        });


        modelBuilder.Entity<DeadlineShare>(share =>
        {
            share.HasKey(s => new { s.DeadlineId, s.SharedWithUserId });

            share.HasIndex(s => s.SharedWithUserId);

            share.HasOne(s => s.Deadline)
                .WithMany()
                .HasForeignKey(s => s.DeadlineId)
                .OnDelete(DeleteBehavior.Cascade);

            share.HasOne<AppUser>()
                .WithMany()
                .HasForeignKey(s => s.SharedWithUserId)
                .OnDelete(DeleteBehavior.Cascade);

            // Mặc định chỉ CHỦ deadline thấy các lượt chia sẻ của nó.
            // Phía người được chia sẻ đọc qua Data/SharedDeadlineQueries.cs.
            share.HasQueryFilter(s => s.Deadline!.UserId == currentUserId);
        });
    }
}
