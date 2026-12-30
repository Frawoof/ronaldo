using System.Net;
using System.Net.Http.Json;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Tests;

public class TagAndChecklistTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static async Task<TagResponse> CreateTagAsync(HttpClient client, string name = "Toán rời rạc")
    {
        var response = await client.PostAsJsonAsync("/api/tags", new SaveTagRequest(name, "#3B82F6"), ApiJson.Options);
        response.EnsureSuccessStatusCode();

        return (await response.Content.ReadFromJsonAsync<TagResponse>(ApiJson.Options))!;
    }


    private static async Task<DeadlineResponse> CreateDeadlineAsync(HttpClient client, SaveDeadlineRequest request)
    {
        var response = await client.PostAsJsonAsync("/api/deadlines", request, ApiJson.Options);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        return (await response.Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options))!;
    }


    // ---------- Tag ----------

    [Fact]
    public async Task OtherUserCannotSeeChangeOrUseMyTag()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var tag = await CreateTagAsync(ownerClient);


        var strangerTags = await strangerClient.GetFromJsonAsync<List<TagResponse>>("/api/tags", ApiJson.Options);
        var updateResponse = await strangerClient.PutAsJsonAsync($"/api/tags/{tag.Id}", new SaveTagRequest("Bị sửa", "#000000"), ApiJson.Options);
        var deleteResponse = await strangerClient.DeleteAsync($"/api/tags/{tag.Id}");

        Assert.Empty(strangerTags!);
        Assert.Equal(HttpStatusCode.NotFound, updateResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, deleteResponse.StatusCode);


        // Gắn tag của người khác vào deadline của mình → bị từ chối
        var request = new SaveDeadlineRequest("Mượn tag", DateTimeOffset.UtcNow.AddDays(1), null, null, TagId: tag.Id);
        var createResponse = await strangerClient.PostAsJsonAsync("/api/deadlines", request, ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, createResponse.StatusCode);
    }


    [Fact]
    public async Task DeletingTagKeepsDeadlineButRemovesTag()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var tag = await CreateTagAsync(client);
        var deadline = await CreateDeadlineAsync(client,
            new SaveDeadlineRequest("Có tag", DateTimeOffset.UtcNow.AddDays(1), null, null, TagId: tag.Id));

        Assert.Equal(tag.Id, deadline.TagId);

        await client.DeleteAsync($"/api/tags/{tag.Id}");

        var deadlines = await client.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        var stillThere = Assert.Single(deadlines!, d => d.Id == deadline.Id);

        Assert.Null(stillThere.TagId);
    }


    [Fact]
    public async Task DuplicateOrInvalidTagIsRejected()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        await CreateTagAsync(client, "Mạng máy tính");

        var duplicate = await client.PostAsJsonAsync("/api/tags", new SaveTagRequest("mạng MÁY tính", "#ffffff"), ApiJson.Options);
        var badColor = await client.PostAsJsonAsync("/api/tags", new SaveTagRequest("Khác", "red"), ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, badColor.StatusCode);
    }


    [Fact]
    public async Task LongTagNameIsKeptInFullUpToTheLimit()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        // Chữ có dấu, để chắc chắn giới hạn tính theo ký tự chứ không theo byte
        var longestName = new string('ế', SaveTagRequestValidator.maxNameLength);
        var tooLongName = longestName + "ế";


        // Tạo mới
        var created = await CreateTagAsync(client, longestName);
        var createTooLong = await client.PostAsJsonAsync("/api/tags", new SaveTagRequest(tooLongName, "#ffffff"), ApiJson.Options);

        Assert.Equal(longestName, created.Name);
        Assert.Equal(HttpStatusCode.BadRequest, createTooLong.StatusCode);


        // Đổi tên
        var shortTag = await CreateTagAsync(client, "Tên ngắn");
        var renamedName = "Lớp: " + new string('đ', SaveTagRequestValidator.maxNameLength - 5);

        var rename = await client.PutAsJsonAsync($"/api/tags/{shortTag.Id}", new SaveTagRequest(renamedName, "#ffffff"), ApiJson.Options);
        var renameTooLong = await client.PutAsJsonAsync($"/api/tags/{shortTag.Id}", new SaveTagRequest(tooLongName, "#ffffff"), ApiJson.Options);

        Assert.Equal(HttpStatusCode.OK, rename.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, renameTooLong.StatusCode);


        // Đọc lại từ database: đủ chữ, không bị cắt
        var tags = await client.GetFromJsonAsync<List<TagResponse>>("/api/tags", ApiJson.Options);

        Assert.Equal(longestName, Assert.Single(tags!, t => t.Id == created.Id).Name);
        Assert.Equal(renamedName, Assert.Single(tags!, t => t.Id == shortTag.Id).Name);
    }


    // ---------- Ưu tiên, mốc nhắc, checklist ----------

    [Fact]
    public async Task NewFieldsAreSavedAndChecklistCanBeToggled()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var request = new SaveDeadlineRequest(
            "Đồ án",
            DateTimeOffset.UtcNow.AddDays(5),
            null,
            null,
            Priority: DeadlinePriority.High,
            ReminderOffsetsMinutes: [60, 4320, 60, 1440],
            Checklist: [new ChecklistItemRequest(null, "Viết báo cáo", false), new ChecklistItemRequest(null, "Làm slide", false)]);

        var deadline = await CreateDeadlineAsync(client, request);

        Assert.Equal(DeadlinePriority.High, deadline.Priority);
        Assert.Equal(DeadlineKind.Assignment, deadline.Kind);
        Assert.Equal([4320, 1440, 60], deadline.ReminderOffsetsMinutes);
        Assert.Equal(2, deadline.Checklist.Count);


        var itemId = deadline.Checklist[0].Id;
        var toggleUrl = $"/api/deadlines/{deadline.Id}/checklist/{itemId}/toggle";

        var strangerToggle = await strangerClient.PostAsync(toggleUrl, null);
        Assert.Equal(HttpStatusCode.NotFound, strangerToggle.StatusCode);

        var toggled = await (await client.PostAsync(toggleUrl, null)).Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options);
        Assert.True(toggled!.Checklist[0].IsDone);
        Assert.False(toggled.Checklist[1].IsDone);
    }


    [Fact]
    public async Task InvalidRemindersOrChecklistAreRejected()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var dueAt = DateTimeOffset.UtcNow.AddDays(1);

        var negativeReminder = new SaveDeadlineRequest("A", dueAt, null, null, ReminderOffsetsMinutes: [-5]);
        var emptyChecklistItem = new SaveDeadlineRequest("A", dueAt, null, null, Checklist: [new ChecklistItemRequest(null, "  ", false)]);

        var first = await client.PostAsJsonAsync("/api/deadlines", negativeReminder, ApiJson.Options);
        var second = await client.PostAsJsonAsync("/api/deadlines", emptyChecklistItem, ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, first.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, second.StatusCode);
    }


    // ---------- Lặp lại ----------

    [Fact]
    public async Task CompletingWeeklyDeadlineCreatesNextOneOnce()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var dueAt = DateTimeOffset.UtcNow.AddHours(3);
        var deadline = await CreateDeadlineAsync(client, new SaveDeadlineRequest(
            "Bài tập thứ Hai", dueAt, null, null,
            Recurrence: DeadlineRecurrence.Weekly,
            Checklist: [new ChecklistItemRequest(null, "Làm bài", true)]));


        var firstComplete = await (await client.PostAsync($"/api/deadlines/{deadline.Id}/complete", null))
            .Content.ReadFromJsonAsync<CompleteDeadlineResponse>(ApiJson.Options);

        var next = firstComplete!.NextOccurrence!;

        Assert.Equal("Bài tập thứ Hai", next.Title);
        Assert.Equal(DeadlineRecurrence.Weekly, next.Recurrence);
        Assert.Equal(dueAt.UtcDateTime.AddDays(7), next.DueAt, TimeSpan.FromSeconds(1));
        Assert.False(next.Checklist[0].IsDone);


        // Bấm "xong" lần nữa không tạo thêm kỳ mới
        var secondComplete = await (await client.PostAsync($"/api/deadlines/{deadline.Id}/complete", null))
            .Content.ReadFromJsonAsync<CompleteDeadlineResponse>(ApiJson.Options);

        Assert.Null(secondComplete!.NextOccurrence);

        var all = await client.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        Assert.Equal(2, all!.Count(d => d.Title == "Bài tập thứ Hai"));
    }
}
