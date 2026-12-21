using Ronaldo.Api.Models;
using Ronaldo.Api.Services;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Tests;

/// <summary>
/// Test các hàm tính toán thuần, không cần database.
/// </summary>
public class ReminderLogicTests
{
    private static readonly DateTime dueAt = new(2026, 12, 25, 16, 0, 0, DateTimeKind.Utc);

    private static readonly HashSet<int> nothingSent = [];


    // ---------- ReminderPlanner.Decide ----------

    [Fact]
    public void NothingIsSentBeforeFirstOffset()
    {
        var decision = ReminderPlanner.Decide(dueAt, [1440, 60], nothingSent, dueAt.AddDays(-2));

        Assert.Null(decision.OffsetToSend);
        Assert.Empty(decision.OffsetsToMarkSent);
    }


    [Fact]
    public void OnlyClosestOffsetIsSentWhenSeveralAreReachedTogether()
    {
        // Tạo deadline sát giờ: cả mốc 1 ngày và 1 giờ đều đã qua → chỉ gửi 1 thông báo
        var decision = ReminderPlanner.Decide(dueAt, [1440, 60], nothingSent, dueAt.AddMinutes(-30));

        Assert.Equal(60, decision.OffsetToSend);
        Assert.Equal([1440, 60], decision.OffsetsToMarkSent.Order().Reverse());
    }


    [Fact]
    public void AlreadySentOffsetIsNotSentAgain()
    {
        var decision = ReminderPlanner.Decide(dueAt, [1440, 60], new HashSet<int> { 1440 }, dueAt.AddHours(-20));

        Assert.Null(decision.OffsetToSend);
    }


    [Fact]
    public void VeryLateReminderIsSkippedButMarked()
    {
        // Server ngủ quá lâu: mốc "trước 1 ngày" đã qua 10 tiếng → bỏ, không gửi tin cũ
        var decision = ReminderPlanner.Decide(dueAt, [1440], nothingSent, dueAt.AddHours(-14));

        Assert.Null(decision.OffsetToSend);
        Assert.Equal([1440], decision.OffsetsToMarkSent);
    }


    // ---------- Tóm tắt buổi sáng ----------

    [Theory]
    [InlineData(23, 59, false)] // 6:59 giờ VN: chưa tới giờ
    [InlineData(0, 5, true)]    // 7:05 giờ VN
    [InlineData(2, 30, true)]   // 9:30 giờ VN: vẫn trong 3 tiếng
    [InlineData(3, 1, false)]   // 10:01 giờ VN: quá muộn, bỏ qua hôm nay
    public void DigestIsSentInMorningWindow(int utcHour, int utcMinute, bool expected)
    {
        var vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
        var nowUtc = new DateTime(2026, 12, 21, utcHour, utcMinute, 0, DateTimeKind.Utc);

        Assert.Equal(expected, ReminderPlanner.ShouldSendDigest(nowUtc, vietnam, 7, 0, lastDigestDate: null));
    }


    [Fact]
    public void DigestIsSentOnlyOncePerDay()
    {
        var vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
        var nowUtc = new DateTime(2026, 12, 21, 0, 30, 0, DateTimeKind.Utc); // 7:30 sáng 21/12 giờ VN

        Assert.False(ReminderPlanner.ShouldSendDigest(nowUtc, vietnam, 7, 0, new DateOnly(2026, 12, 21)));
        Assert.True(ReminderPlanner.ShouldSendDigest(nowUtc, vietnam, 7, 0, new DateOnly(2026, 12, 20)));
    }


    [Theory]
    [InlineData(10, 29, false)] // 17:29 giờ VN: chưa tới 17:30
    [InlineData(10, 30, true)]  // 17:30 đúng giờ
    [InlineData(13, 29, true)]  // 20:29: vẫn trong 3 tiếng
    [InlineData(13, 31, false)] // 20:31: quá 3 tiếng
    public void DigestRespectsMinute(int utcHour, int utcMinute, bool expected)
    {
        var vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
        var nowUtc = new DateTime(2026, 12, 21, utcHour, utcMinute, 0, DateTimeKind.Utc);

        Assert.Equal(expected, ReminderPlanner.ShouldSendDigest(nowUtc, vietnam, 17, 30, lastDigestDate: null));
    }


    // ---------- Lặp lại ----------

    [Fact]
    public void WeeklyRecurrenceSkipsToNextFutureWeek()
    {
        // Lỡ 3 tuần mới đánh dấu xong → kỳ sau phải ở tương lai
        var now = dueAt.AddDays(20);

        var nextDueAt = RecurrenceCalculator.GetNextDueAt(dueAt, DeadlineRecurrence.Weekly, now);

        Assert.Equal(dueAt.AddDays(21), nextDueAt);
    }


    [Fact]
    public void DailyRecurrenceMovesToTomorrow()
    {
        var nextDueAt = RecurrenceCalculator.GetNextDueAt(dueAt, DeadlineRecurrence.Daily, dueAt.AddHours(-1));

        Assert.Equal(dueAt.AddDays(1), nextDueAt);
    }


    [Fact]
    public void MonthlyRecurrenceKeepsDayOfMonth()
    {
        var nextDueAt = RecurrenceCalculator.GetNextDueAt(dueAt, DeadlineRecurrence.Monthly, dueAt);

        Assert.Equal(new DateTime(2027, 1, 25, 16, 0, 0, DateTimeKind.Utc), nextDueAt);
    }


    // ---------- Câu chữ ----------

    [Fact]
    public void DurationIsFormattedInVietnamese()
    {
        Assert.Equal("1 ngày 2 giờ", VietnameseText.FormatDuration(TimeSpan.FromHours(26)));
        Assert.Equal("45 phút", VietnameseText.FormatDuration(TimeSpan.FromMinutes(45)));
        Assert.Equal("1 phút", VietnameseText.FormatDuration(TimeSpan.FromSeconds(5)));
    }


    // ---------- Cấu hình push ----------

    [Theory]
    [InlineData("me@gmail.com", "mailto:me@gmail.com")]
    [InlineData("  mailto:me@gmail.com ", "mailto:me@gmail.com")]
    [InlineData("https://ronaldo.onrender.com", "https://ronaldo.onrender.com")]
    public void PushSubjectGetsMailtoPrefixWhenMissing(string input, string expected)
    {
        Assert.Equal(expected, PushOptions.NormalizeSubject(input));
    }
}
