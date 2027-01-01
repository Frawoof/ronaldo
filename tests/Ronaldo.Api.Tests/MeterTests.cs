using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Tests;

public class MeterTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static readonly TimeZoneInfo vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");

    private static DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, vietnam));

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());

        return (await response.Content.ReadFromJsonAsync<T>(ApiJson.Options))!;
    }

    private static async Task<MeterResponse> CreateMeterAsync(HttpClient client, int value) => await ReadAsync<MeterResponse>(
        await client.PostAsJsonAsync("/api/meters", new CreateMeterRequest("Xe Wave", "km", Today, value), ApiJson.Options));

    private static SaveHabitRequest OilChange(Guid meterId, int startValue, int daysAgo) => new(
        "Thay dầu", "🛢️", "#f97316", HabitSchedule.Meter, null, 0, Today.AddDays(-daysAgo), 9 * 60, meterId, 2000, 6, startValue);

    private static async Task<HabitResponse> CreateHabitAsync(HttpClient client, SaveHabitRequest request) =>
        await ReadAsync<HabitResponse>(await client.PostAsJsonAsync("/api/habits", request, ApiJson.Options));

    private static Task<HttpResponseMessage> PutValueAsync(HttpClient client, string path, int value) =>
        client.PutAsJsonAsync(path, new MeterValueRequest(value), ApiJson.Options);


    [Fact]
    public async Task DoingTheJobRecordsValueAndUpdatesTheMeter()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var meter = await CreateMeterAsync(client, 11_500);
        var habit = await CreateHabitAsync(client, OilChange(meter.Id, 10_000, 30));

        // Lần làm trước khi dùng app giúp đoán tốc độ ngay: 1500 km / 30 ngày
        var withSpeed = Assert.Single((await client.GetFromJsonAsync<List<MeterResponse>>("/api/meters", ApiJson.Options))!);
        Assert.Equal(50, withSpeed.PerDay);

        var url = $"/api/habits/{habit.Id}/meter-checks/{Today:yyyy-MM-dd}";
        Assert.Equal(HttpStatusCode.BadRequest, (await PutValueAsync(client, url, 9_000)).StatusCode);

        var done = await ReadAsync<HabitResponse>(await PutValueAsync(client, url, 12_050));
        Assert.Equal(new MeterCheckResponse(Today, 12_050), Assert.Single(done.MeterChecks));

        var updated = Assert.Single((await client.GetFromJsonAsync<List<MeterResponse>>("/api/meters", ApiJson.Options))!);
        Assert.Equal(12_050, updated.Readings[^1].Value);

        Assert.Empty((await ReadAsync<HabitResponse>(await client.DeleteAsync(url))).MeterChecks);

        // Xóa đồng hồ thì việc dùng nó cũng mất
        await client.DeleteAsync($"/api/meters/{meter.Id}");
        Assert.Empty((await client.GetFromJsonAsync<List<HabitResponse>>("/api/habits", ApiJson.Options))!);
    }


    [Fact]
    public async Task ReadingsNeverGoBackwards()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var meter = await CreateMeterAsync(client, 5_000);
        string UrlFor(int daysAgo) => $"/api/meters/{meter.Id}/readings/{Today.AddDays(-daysAgo):yyyy-MM-dd}";

        Assert.Equal(HttpStatusCode.BadRequest, (await PutValueAsync(client, UrlFor(5), 5_001)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await PutValueAsync(client, UrlFor(5), 4_000)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PutValueAsync(client, UrlFor(0), 3_999)).StatusCode);

        // Gõ nhầm thì ghi đè hoặc xóa được, nhưng không xóa hết
        Assert.Equal(HttpStatusCode.OK, (await PutValueAsync(client, UrlFor(0), 4_500)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.DeleteAsync(UrlFor(0))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.DeleteAsync(UrlFor(5))).StatusCode);
    }


    [Fact]
    public async Task OtherUserCannotUseMyMeter()
    {
        var (owner, _) = await factory.CreateSignedInClientAsync();
        var (stranger, _) = await factory.CreateSignedInClientAsync();
        var meter = await CreateMeterAsync(owner, 100);

        Assert.Empty((await stranger.GetFromJsonAsync<List<MeterResponse>>("/api/meters", ApiJson.Options))!);
        Assert.Equal(HttpStatusCode.NotFound, (await PutValueAsync(stranger, $"/api/meters/{meter.Id}/readings/{Today:yyyy-MM-dd}", 200)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/api/meters/{meter.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await stranger.PostAsJsonAsync("/api/habits", OilChange(meter.Id, 0, 1), ApiJson.Options)).StatusCode);
    }


    [Fact]
    public void DueByValueByEstimateOrByMonths()
    {
        var start = new DateOnly(2027, 1, 1);
        var meter = new Meter { Readings = [new() { Date = start, Value = 10_000 }, new() { Date = start.AddDays(10), Value = 10_500 }] };
        var habit = new Habit { Schedule = HabitSchedule.Meter, StartDate = start, StartValue = 10_000, EveryAmount = 2000, EveryMonths = 6 };

        Assert.False(MeterCalculator.IsDue(habit, meter, start.AddDays(39)));
        Assert.True(MeterCalculator.IsDue(habit, meter, start.AddDays(40)));

        meter.Readings.RemoveAt(1);
        Assert.Null(MeterCalculator.PerDay(meter));
        Assert.False(MeterCalculator.IsDue(habit, meter, new DateOnly(2027, 6, 30)));
        Assert.True(MeterCalculator.IsDue(habit, meter, new DateOnly(2027, 7, 1)));
    }


    [Fact]
    public async Task RemindsEveryThreeDaysWhenDueAndAsksForStaleReading()
    {
        var (client, userId) = await factory.CreateSignedInClientAsync();
        var keys = new PushSubscriptionKeys("BPublicKeyOfTheBrowser", "authSecret");
        await client.PostAsJsonAsync("/api/push/subscriptions", new PushSubscriptionRequest($"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}", keys), ApiJson.Options);

        // 50 km/ngày, còn 1000 km: khoảng 20 ngày nữa tới mốc
        var meter = await CreateMeterAsync(client, 11_000);
        var habit = await CreateHabitAsync(client, OilChange(meter.Id, 10_000, 20));

        var service = factory.Services.GetRequiredService<ReminderService>();
        Task RunOn(int daysLater) => service.RunOnceAsync(
            TimeZoneInfo.ConvertTimeToUtc(Today.AddDays(daysLater).ToDateTime(new TimeOnly(9, 5)), vietnam));
        int CountFor(string tag) => factory.PushSender.MessagesFor(userId).Count(m => m.Tag == tag);

        await RunOn(13);
        Assert.Equal(0, CountFor($"meter-{meter.Id}"));

        await RunOn(14);
        await RunOn(15);
        Assert.Equal((1, 0), (CountFor($"meter-{meter.Id}"), CountFor($"habit-{habit.Id}")));

        foreach (var day in new[] { 20, 21, 22, 23 }) await RunOn(day);
        Assert.Equal(2, CountFor($"habit-{habit.Id}"));
    }
}
