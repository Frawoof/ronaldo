using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;
using Ronaldo.Api.Services.Push;
using Ronaldo.Api.Services.Realtime;

namespace Ronaldo.Api.Tests;

public class NotificationTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static PushSubscriptionRequest NewSubscription() => new(
        $"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}",
        new PushSubscriptionKeys("BPublicKeyOfTheBrowser", "authSecret"));


    private async Task<(HttpClient client, Guid userId)> CreateUserWithDeviceAsync()
    {
        var (client, userId) = await factory.CreateSignedInClientAsync();

        var response = await client.PostAsJsonAsync("/api/push/subscriptions", NewSubscription(), ApiJson.Options);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        return (client, userId);
    }


    private async Task<DeadlineResponse> CreateDeadlineAsync(HttpClient client, DateTimeOffset dueAt, List<int> reminders)
    {
        var request = new SaveDeadlineRequest("Nộp đồ án", dueAt, null, null, ReminderOffsetsMinutes: reminders);
        var response = await client.PostAsJsonAsync("/api/deadlines", request, ApiJson.Options);

        return (await response.Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options))!;
    }


    private List<PushMessage> DeadlineMessagesFor(Guid userId, Guid deadlineId)
    {
        return factory.PushSender.MessagesFor(userId).Where(m => m.DeadlineId == deadlineId).ToList();
    }


    private Task RunReminderServiceAt(DateTime now)
    {
        return factory.Services.GetRequiredService<ReminderService>().RunOnceAsync(now);
    }


    // ---------- Nhắc theo mốc ----------

    [Fact]
    public async Task RemindersAreSentOnceAtEachOffset()
    {
        var (client, userId) = await CreateUserWithDeviceAsync();

        var now = DateTime.UtcNow;
        var deadline = await CreateDeadlineAsync(client, now.AddHours(30), [1440, 60]);


        await RunReminderServiceAt(now);
        Assert.Empty(DeadlineMessagesFor(userId, deadline.Id));

        // Tới mốc "trước 1 ngày" (30h − 24h = 6h nữa)
        await RunReminderServiceAt(now.AddHours(6).AddMinutes(1));
        Assert.Single(DeadlineMessagesFor(userId, deadline.Id));

        // Chạy lại cùng lúc: không gửi trùng
        await RunReminderServiceAt(now.AddHours(6).AddMinutes(2));
        Assert.Single(DeadlineMessagesFor(userId, deadline.Id));

        // Tới mốc "trước 1 giờ"
        await RunReminderServiceAt(now.AddHours(29).AddMinutes(1));
        var messages = DeadlineMessagesFor(userId, deadline.Id);

        Assert.Equal(2, messages.Count);
        Assert.Contains("Còn 59 phút", messages[1].Body);
    }


    [Fact]
    public async Task CompletedDeadlineIsNotReminded()
    {
        var (client, userId) = await CreateUserWithDeviceAsync();

        var now = DateTime.UtcNow;
        var deadline = await CreateDeadlineAsync(client, now.AddHours(2), [60]);

        await client.PostAsync($"/api/deadlines/{deadline.Id}/complete", null);
        await RunReminderServiceAt(now.AddHours(1).AddMinutes(1));

        Assert.Empty(DeadlineMessagesFor(userId, deadline.Id));
    }


    [Fact]
    public async Task ChangingDueDateAllowsRemindersAgain()
    {
        var (client, userId) = await CreateUserWithDeviceAsync();

        var now = DateTime.UtcNow;
        var deadline = await CreateDeadlineAsync(client, now.AddMinutes(30), [60]);

        await RunReminderServiceAt(now);
        Assert.Single(DeadlineMessagesFor(userId, deadline.Id));

        // Dời hạn sang ngày mai → mốc "trước 1 giờ" phải được nhắc lại
        var newDueAt = now.AddDays(1);
        await client.PutAsJsonAsync($"/api/deadlines/{deadline.Id}",
            new SaveDeadlineRequest("Nộp đồ án", newDueAt, null, null, ReminderOffsetsMinutes: [60]), ApiJson.Options);

        await RunReminderServiceAt(newDueAt.AddMinutes(-59));
        Assert.Equal(2, DeadlineMessagesFor(userId, deadline.Id).Count);
    }


    // ---------- Nhắc lại sau ----------

    [Fact]
    public async Task SnoozedDeadlineIsRemindedAgain()
    {
        var (client, userId) = await CreateUserWithDeviceAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var deadline = await CreateDeadlineAsync(client, DateTime.UtcNow.AddDays(3), []);
        var snoozeUrl = $"/api/deadlines/{deadline.Id}/snooze";

        var tooShort = await client.PostAsJsonAsync(snoozeUrl, new SnoozeRequest(1), ApiJson.Options);
        var stranger = await strangerClient.PostAsJsonAsync(snoozeUrl, new SnoozeRequest(60), ApiJson.Options);
        var valid = await client.PostAsJsonAsync(snoozeUrl, new SnoozeRequest(60), ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, tooShort.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, stranger.StatusCode);
        Assert.Equal(HttpStatusCode.OK, valid.StatusCode);


        await RunReminderServiceAt(DateTime.UtcNow.AddMinutes(30));
        Assert.Empty(DeadlineMessagesFor(userId, deadline.Id));

        await RunReminderServiceAt(DateTime.UtcNow.AddMinutes(61));
        var message = Assert.Single(DeadlineMessagesFor(userId, deadline.Id));

        Assert.StartsWith("🔁", message.Title);
    }


    // ---------- Thiết bị ----------

    [Fact]
    public async Task UserCannotRemoveSomeoneElsesDevice()
    {
        var (ownerClient, ownerId) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var subscription = NewSubscription();
        await ownerClient.PostAsJsonAsync("/api/push/subscriptions", subscription, ApiJson.Options);

        await strangerClient.PostAsJsonAsync("/api/push/subscriptions/remove", new UnsubscribeRequest(subscription.Endpoint), ApiJson.Options);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var device = await db.PushDevices.IgnoreQueryFilters().SingleAsync(d => d.Endpoint == subscription.Endpoint);
        Assert.Equal(ownerId, device.UserId);
    }


    // ---------- Cài đặt ----------

    [Fact]
    public async Task SettingsAreValidatedAndSaved()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var badZone = await client.PutAsJsonAsync("/api/settings", new SaveSettingsRequest("Mars/Olympus", true, 7), ApiJson.Options);
        var badHour = await client.PutAsJsonAsync("/api/settings", new SaveSettingsRequest("Asia/Ho_Chi_Minh", true, 25), ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, badZone.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, badHour.StatusCode);

        var badMinute = await client.PutAsJsonAsync("/api/settings", new SaveSettingsRequest("Asia/Ho_Chi_Minh", true, 7, 60), ApiJson.Options);
        Assert.Equal(HttpStatusCode.BadRequest, badMinute.StatusCode);

        await client.PutAsJsonAsync("/api/settings", new SaveSettingsRequest("Asia/Tokyo", false, 6, 45), ApiJson.Options);
        var saved = await client.GetFromJsonAsync<SettingsResponse>("/api/settings", ApiJson.Options);

        Assert.Equal(new SettingsResponse("Asia/Tokyo", false, 6, 45), saved);
    }


    [Fact]
    public async Task TestDigestCountsExams()
    {
        var (client, userId) = await CreateUserWithDeviceAsync();

        var exam = new SaveDeadlineRequest("Thi giữa kỳ", DateTimeOffset.UtcNow.AddDays(2), null, null, Kind: DeadlineKind.Exam);
        await client.PostAsJsonAsync("/api/deadlines", exam, ApiJson.Options);

        var response = await client.PostAsync("/api/push/test-digest", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var digest = factory.PushSender.MessagesFor(userId).Last(message => message.Tag == "daily-digest");
        Assert.Contains("1 bài kiểm tra", digest.Body);
    }


    // ---------- Đồng bộ tức thì ----------

    [Fact]
    public async Task WriteNotifiesOnlyTheSameUsersOtherDevices()
    {
        var (client, userId) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var notifier = factory.Services.GetRequiredService<ChangeNotifier>();
        var (listenerId, reader) = notifier.Subscribe(userId);

        try
        {
            // Người khác thay đổi dữ liệu của họ → mình không nhận gì
            await CreateDeadlineAsync(strangerClient, DateTime.UtcNow.AddDays(1), []);
            Assert.False(reader.TryRead(out _));

            // Đọc dữ liệu (GET) cũng không phát sự kiện
            await client.GetAsync("/api/deadlines");
            Assert.False(reader.TryRead(out _));

            // Mình thêm deadline → các thiết bị của mình nhận "deadlines"
            await CreateDeadlineAsync(client, DateTime.UtcNow.AddDays(1), []);
            Assert.True(reader.TryRead(out var changeType));
            Assert.Equal("deadlines", changeType);
        }
        finally
        {
            notifier.Unsubscribe(userId, listenerId);
        }
    }


    [Fact]
    public async Task EventStreamDeliversChangeOverHttp()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/events");

        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
        Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);

        using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
        using var reader = new StreamReader(stream);

        // Sự kiện đầu tiên luôn là "ready"
        Assert.Equal("event: ready", await reader.ReadLineAsync(timeout.Token));
        await reader.ReadLineAsync(timeout.Token);
        await reader.ReadLineAsync(timeout.Token);

        // Thiết bị khác của cùng người dùng thêm deadline
        await CreateDeadlineAsync(client, DateTime.UtcNow.AddDays(1), []);

        var eventLine = await reader.ReadLineAsync(timeout.Token);
        var dataLine = await reader.ReadLineAsync(timeout.Token);

        Assert.Equal("event: changed", eventLine);
        Assert.Equal("data: deadlines", dataLine);
    }
}
