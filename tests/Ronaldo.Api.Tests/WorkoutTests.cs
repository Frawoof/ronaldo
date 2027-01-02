using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Tests;

public class WorkoutTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static readonly TimeZoneInfo vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");

    private static DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, vietnam));

    private static SaveWorkoutPlanRequest TwoOnOneOff(int? reminder = null) => new([], 2, 1, Today, reminder,
    [
        new(null, "Đẩy", [new() { Name = "Bench press", Sets = 3, Reps = "8-12" }]),
        new(null, "Kéo", []),
    ]);

    private static async Task<WorkoutDataResponse> ReadAsync(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());

        return (await response.Content.ReadFromJsonAsync<WorkoutDataResponse>(ApiJson.Options))!;
    }

    private static async Task<WorkoutDataResponse> SavePlanAsync(HttpClient client, SaveWorkoutPlanRequest request) =>
        await ReadAsync(await client.PutAsJsonAsync("/api/workouts/plan", request, ApiJson.Options));

    private static Task<HttpResponseMessage> SaveSessionAsync(HttpClient client, DateOnly date, Guid? workoutId, decimal? weight = 40) =>
        client.PutAsJsonAsync($"/api/workouts/sessions/{date:yyyy-MM-dd}", new SaveWorkoutSessionRequest(workoutId, "Đẩy", "", [
            new() { Name = "Bench press", Sets = [new() { Weight = weight, Reps = 10 }, new() { Weight = null, Reps = 8 }] },
        ]), ApiJson.Options);


    [Fact]
    public async Task SessionKeepsWeightsEvenWhenPlanChanges()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var data = await SavePlanAsync(client, TwoOnOneOff());

        await ReadAsync(await SaveSessionAsync(client, Today, data.Workouts[0].Id, 42.5m));

        // Bỏ buổi "Đẩy", đổi tên "Kéo": id giữ nguyên, lịch sử không đổi
        var changed = await SavePlanAsync(client, TwoOnOneOff() with { Workouts = [new(data.Workouts[1].Id, "Lưng", [])] });
        Assert.Equal((data.Workouts[1].Id, "Lưng"), (Assert.Single(changed.Workouts).Id, changed.Workouts[0].Name));
        Assert.Single(changed.Plan!.Phases);

        var sets = Assert.Single(Assert.Single(changed.Sessions).Exercises).Sets;
        Assert.Equal([(42.5m, 10), (null, 8)], sets.Select(set => (set.Weight, set.Reps!.Value)));

        Assert.Empty((await ReadAsync(await client.DeleteAsync($"/api/workouts/sessions/{Today:yyyy-MM-dd}"))).Sessions);
    }


    [Fact]
    public async Task SkippingShiftsTheCycleAndCanBeUndone()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        await SavePlanAsync(client, TwoOnOneOff());

        string Pattern(WorkoutDataResponse data)
        {
            var plan = new WorkoutPlan { Phases = data.Plan!.Phases, SkippedDates = data.Plan.SkippedDates, Pauses = data.Plan.Pauses };
            return string.Concat(Enumerable.Range(0, 7).Select(day => WorkoutCalendar.IsTrainingDay(plan, Today.AddDays(day)) ? 'T' : '-'));
        }

        var skipped = await ReadAsync(await client.PutAsync("/api/workouts/skips/today", null));
        Assert.Equal("-TT-TT-", Pattern(skipped));
        Assert.Equal("TT-TT-T", Pattern(await ReadAsync(await client.DeleteAsync("/api/workouts/skips/today"))));

        // Xin nghỉ rồi lại tập thì lịch trở về như cũ
        await client.PutAsync("/api/workouts/skips/today", null);
        Assert.Equal("TT-TT-T", Pattern(await ReadAsync(await SaveSessionAsync(client, Today, null))));

        // Theo thứ
        var weekday = (int)Today.AddDays(1).DayOfWeek;
        Assert.Equal("-T-----", Pattern(await SavePlanAsync(client, TwoOnOneOff() with { Weekdays = [weekday] })));

        // Tạm dừng
        Assert.Equal("-------", Pattern(await ReadAsync(await client.PutAsJsonAsync("/api/workouts/plan/pause", new PauseHabitRequest(true), ApiJson.Options))));
    }


    [Fact]
    public async Task BadInputAndOtherUsersAreRejected()
    {
        var (owner, _) = await factory.CreateSignedInClientAsync();
        var (stranger, _) = await factory.CreateSignedInClientAsync();
        var data = await SavePlanAsync(owner, TwoOnOneOff());
        await SaveSessionAsync(owner, Today, null);

        var seen = (await stranger.GetFromJsonAsync<WorkoutDataResponse>("/api/workouts", ApiJson.Options))!;
        Assert.Null(seen.Plan);
        Assert.Empty(seen.Workouts);
        Assert.Empty(seen.Sessions);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/api/workouts/sessions/{Today:yyyy-MM-dd}")).StatusCode);

        // Gửi id buổi tập của người khác thì thành buổi mới, không sửa được của họ
        await SavePlanAsync(stranger, TwoOnOneOff() with { Workouts = [new(data.Workouts[0].Id, "Chiếm", [])] });
        Assert.Equal("Đẩy", (await owner.GetFromJsonAsync<WorkoutDataResponse>("/api/workouts", ApiJson.Options))!.Workouts[0].Name);

        foreach (var bad in new[] { TwoOnOneOff() with { TrainDays = 0 }, TwoOnOneOff() with { Workouts = [] }, TwoOnOneOff() with { Weekdays = [9] } })
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/workouts/plan", bad, ApiJson.Options)).StatusCode);
        }

        Assert.Equal(HttpStatusCode.BadRequest, (await SaveSessionAsync(owner, Today, null, -1)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await SaveSessionAsync(owner, Today.AddDays(5), null)).StatusCode);
    }


    [Fact]
    public async Task RemindsOnlyOnTrainingDays()
    {
        var (client, userId) = await factory.CreateSignedInClientAsync();
        var keys = new PushSubscriptionKeys("BPublicKeyOfTheBrowser", "authSecret");
        await client.PostAsJsonAsync("/api/push/subscriptions", new PushSubscriptionRequest($"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}", keys), ApiJson.Options);
        var data = await SavePlanAsync(client, TwoOnOneOff(17 * 60));
        await SaveSessionAsync(client, Today, data.Workouts[0].Id);

        var service = factory.Services.GetRequiredService<ReminderService>();
        Task RunOn(int day, int hour) => service.RunOnceAsync(TimeZoneInfo.ConvertTimeToUtc(Today.AddDays(day).ToDateTime(new TimeOnly(hour, 31)), vietnam));
        List<PushMessage> Sent() => factory.PushSender.MessagesFor(userId).Where(m => m.Tag == "workout").ToList();

        await RunOn(0, 17);
        Assert.Empty(Sent());

        await RunOn(1, 17);
        await RunOn(1, 18);
        Assert.Equal("🏋️ Hôm nay tập: Kéo", Assert.Single(Sent()).Title);

        await RunOn(1, 20);
        await RunOn(2, 17);
        Assert.Equal(2, Sent().Count);
    }
}
