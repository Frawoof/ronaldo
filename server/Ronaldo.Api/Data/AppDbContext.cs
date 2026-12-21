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

            // CHỐT BẢO MẬT: mọi truy vấn Deadlines tự lọc theo người đang đăng nhập.
            // Chỉ lọc theo user ở đây; lọc thùng rác thì viết ở từng truy vấn,
            // để không bao giờ phải dùng IgnoreQueryFilters() trong code xử lý request.
            deadline.HasQueryFilter(d => d.UserId == currentUserId);
        });
    }
}
