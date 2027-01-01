using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Tests;

public class HabitTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static readonly TimeZoneInfo vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");

    private static DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, vietnam));

    private static SaveHabitRequest Daily(int? reminder = null) =>
        new("Uống creatine", "💪", "#22c55e", HabitSchedule.Weekdays, [0, 1, 2, 3, 4, 5, 6], 0, Today, reminder);

    private static async Task<HabitResponse> ReadAsync(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());

        return (await response.Content.ReadFromJsonAsync<HabitResponse>(ApiJson.Options))!;
    }

    private static async Task<HabitResponse> CreateAsync(HttpClient client, SaveHabitRequest request) =>
        await ReadAsync(await client.PostAsJsonAsync("/api/habits", request, ApiJson.Options));


    [Fact]
    public async Task CheckingIsIdempotentAndCanBeUndone()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var habit = await CreateAsync(client, Daily());
        var url = $"/api/habits/{habit.Id}/checks";

        await client.PutAsync($"{url}/{Today:yyyy-MM-dd}", null);
        await client.PutAsync($"{url}/{Today:yyyy-MM-dd}", null);
        var updated = await ReadAsync(await client.PutAsync($"{url}/{Today.AddDays(-1):yyyy-MM-dd}", null));
        Assert.Equal([Today.AddDays(-1), Today], updated.CheckedDates);

        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsync($"{url}/{Today.AddDays(-20):yyyy-MM-dd}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsync($"{url}/{Today.AddDays(5):yyyy-MM-dd}", null)).StatusCode);

        // Sửa và tạm dừng không làm mất các lần đã tick
        await client.PutAsJsonAsync($"/api/habits/{habit.Id}", Daily() with { Name = "Creatine 5g" }, ApiJson.Options);
        var paused = await ReadAsync(await client.PutAsJsonAsync($"/api/habits/{habit.Id}/pause", new PauseHabitRequest(true), ApiJson.Options));
        Assert.Equal(("Creatine 5g", 2), (paused.Name, paused.CheckedDates.Count));
        Assert.Null(Assert.Single(paused.Pauses).ResumedOn);

        var afterUndo = await ReadAsync(await client.DeleteAsync($"{url}/{Today:yyyy-MM-dd}"));
        Assert.Equal([Today.AddDays(-1)], afterUndo.CheckedDates);
    }


    [Fact]
    public async Task OtherUserCannotTouchMyHabit()
    {
        var (owner, _) = await factory.CreateSignedInClientAsync();
        var (stranger, _) = await factory.CreateSignedInClientAsync();
        var habit = await CreateAsync(owner, Daily());

        Assert.Empty((await stranger.GetFromJsonAsync<List<HabitResponse>>("/api/habits", ApiJson.Options))!);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsync($"/api/habits/{habit.Id}/checks/{Today:yyyy-MM-dd}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync($"/api/habits/{habit.Id}", Daily(), ApiJson.Options)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/api/habits/{habit.Id}")).StatusCode);
    }


    [Fact]
    public async Task BadScheduleIsRejected()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        foreach (var bad in new[]
        {
            Daily() with { Name = " " },
            Daily() with { Weekdays = [] },
            Daily() with { Weekdays = [7] },
            Daily() with { Schedule = HabitSchedule.Interval, IntervalDays = 1 },
            Daily() with { ReminderMinutes = 1440 },
        })
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/habits", bad, ApiJson.Options)).StatusCode);
        }
    }


    [Fact]
    public void IntervalCountsFromLastCheckAndSkipsPausedDays()
    {
        var start = new DateOnly(2027, 1, 1);
        var habit = new Habit { Schedule = HabitSchedule.Interval, IntervalDays = 2, StartDate = start };

        Assert.False(HabitCalendar.NeedsDoing(habit, start.AddDays(-1)));
        Assert.True(HabitCalendar.NeedsDoing(habit, start));

        habit.Checks.Add(new HabitCheck { Date = start });
        Assert.False(HabitCalendar.NeedsDoing(habit, start));
        Assert.False(HabitCalendar.NeedsDoing(habit, start.AddDays(1)));
        Assert.True(HabitCalendar.NeedsDoing(habit, start.AddDays(2)));
        Assert.True(HabitCalendar.NeedsDoing(habit, start.AddDays(5)));

        habit.Pauses.Add(new HabitPause { From = start.AddDays(1), ResumedOn = start.AddDays(4) });
        Assert.False(HabitCalendar.NeedsDoing(habit, start.AddDays(3)));
        Assert.False(HabitCalendar.NeedsDoing(habit, start.AddDays(4)));
        Assert.True(HabitCalendar.NeedsDoing(habit, start.AddDays(5)));
    }


    [Fact]
    public async Task RemindsOnceThenOnceMoreInTheEveningUnlessChecked()
    {
        var (client, userId) = await factory.CreateSignedInClientAsync();
        var keys = new PushSubscriptionKeys("BPublicKeyOfTheBrowser", "authSecret");
        await client.PostAsJsonAsync("/api/push/subscriptions", new PushSubscriptionRequest($"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}", keys), ApiJson.Options);

        var ignored = await CreateAsync(client, Daily(8 * 60));
        var done = await CreateAsync(client, Daily(8 * 60));

        var service = factory.Services.GetRequiredService<ReminderService>();
        Task RunAt(int hour, int minute) => service.RunOnceAsync(TimeZoneInfo.ConvertTimeToUtc(Today.ToDateTime(new TimeOnly(hour, minute)), vietnam));
        int CountFor(Guid id) => factory.PushSender.MessagesFor(userId).Count(m => m.HabitCheck?.HabitId == id);

        await RunAt(7, 59);
        Assert.Equal(0, CountFor(ignored.Id));

        await RunAt(8, 0);
        await RunAt(8, 1);
        Assert.Equal((1, 1), (CountFor(ignored.Id), CountFor(done.Id)));

        await client.PutAsync($"/api/habits/{done.Id}/checks/{Today:yyyy-MM-dd}", null);

        await RunAt(20, 30);
        await RunAt(20, 31);
        Assert.Equal((2, 1), (CountFor(ignored.Id), CountFor(done.Id)));
    }
}
