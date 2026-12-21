using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Services.Realtime;

namespace Ronaldo.Api.Tests;

public class SharingTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private async Task<string> GetEmailAsync(Guid userId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        return (await db.Users.SingleAsync(user => user.Id == userId)).Email;
    }


    private static async Task<DeadlineResponse> CreateDeadlineAsync(HttpClient client, string title = "Đồ án nhóm")
    {
        var request = new SaveDeadlineRequest(title, DateTimeOffset.UtcNow.AddDays(2), null, null);
        var response = await client.PostAsJsonAsync("/api/deadlines", request, ApiJson.Options);

        return (await response.Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options))!;
    }


    private static Task<HttpResponseMessage> ShareAsync(HttpClient client, Guid deadlineId, string email)
    {
        return client.PostAsJsonAsync($"/api/deadlines/{deadlineId}/shares", new AddShareRequest(email), ApiJson.Options);
    }


    private static async Task<List<SharedDeadlineResponse>> GetSharedWithMeAsync(HttpClient client)
    {
        return (await client.GetFromJsonAsync<List<SharedDeadlineResponse>>("/api/shared-with-me", ApiJson.Options))!;
    }


    [Fact]
    public async Task SharedDeadlineIsVisibleButNotEditable()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (friendClient, friendId) = await factory.CreateSignedInClientAsync();

        var deadline = await CreateDeadlineAsync(ownerClient);
        var shareResponse = await ShareAsync(ownerClient, deadline.Id, (await GetEmailAsync(friendId)).ToUpperInvariant());

        Assert.Equal(HttpStatusCode.OK, shareResponse.StatusCode);


        // Người được chia sẻ thấy, kèm tên chủ
        var shared = Assert.Single(await GetSharedWithMeAsync(friendClient));
        Assert.Equal(deadline.Id, shared.Deadline.Id);
        Assert.Equal("Test user", shared.OwnerName);

        // ...nhưng không nằm trong danh sách deadline của chính họ
        var friendOwn = await friendClient.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        Assert.DoesNotContain(friendOwn!, d => d.Id == deadline.Id);


        // ...và mọi thao tác sửa / xóa / xong / chia sẻ tiếp đều 404
        var url = $"/api/deadlines/{deadline.Id}";

        var responses = new[]
        {
            await friendClient.PutAsJsonAsync(url, new SaveDeadlineRequest("Bị sửa", DateTimeOffset.UtcNow, null, null), ApiJson.Options),
            await friendClient.PostAsync($"{url}/complete", null),
            await friendClient.DeleteAsync(url),
            await friendClient.GetAsync($"{url}/shares"),
            await ShareAsync(friendClient, deadline.Id, "someone@example.com"),
        };

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.NotFound, response.StatusCode));
    }


    [Fact]
    public async Task StrangerSeesNothing()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (friendClient, friendId) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var deadline = await CreateDeadlineAsync(ownerClient);
        await ShareAsync(ownerClient, deadline.Id, await GetEmailAsync(friendId));

        Assert.Empty(await GetSharedWithMeAsync(strangerClient));

        // Người ngoài không xem được ai đang được chia sẻ
        var recipients = await strangerClient.GetAsync($"/api/deadlines/{deadline.Id}/shares");
        Assert.Equal(HttpStatusCode.NotFound, recipients.StatusCode);
    }


    [Fact]
    public async Task OwnerCanRevokeAndFriendCanLeave()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (friendClient, friendId) = await factory.CreateSignedInClientAsync();
        var friendEmail = await GetEmailAsync(friendId);

        var first = await CreateDeadlineAsync(ownerClient, "Thứ nhất");
        var second = await CreateDeadlineAsync(ownerClient, "Thứ hai");

        await ShareAsync(ownerClient, first.Id, friendEmail);
        await ShareAsync(ownerClient, second.Id, friendEmail);
        Assert.Equal(2, (await GetSharedWithMeAsync(friendClient)).Count);


        // Chủ gỡ quyền xem deadline thứ nhất
        var revoke = await ownerClient.DeleteAsync($"/api/deadlines/{first.Id}/shares/{friendId}");
        var recipientsAfterRevoke = await revoke.Content.ReadFromJsonAsync<List<ShareRecipientResponse>>(ApiJson.Options);

        Assert.Empty(recipientsAfterRevoke!);
        Assert.Equal(second.Id, Assert.Single(await GetSharedWithMeAsync(friendClient)).Deadline.Id);


        // Người được chia sẻ tự bỏ theo dõi deadline thứ hai
        var leave = await friendClient.DeleteAsync($"/api/shared-with-me/{second.Id}");

        Assert.Equal(HttpStatusCode.NoContent, leave.StatusCode);
        Assert.Empty(await GetSharedWithMeAsync(friendClient));
    }


    [Fact]
    public async Task TrashedDeadlineIsHiddenFromFriend()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (friendClient, friendId) = await factory.CreateSignedInClientAsync();

        var deadline = await CreateDeadlineAsync(ownerClient);
        await ShareAsync(ownerClient, deadline.Id, await GetEmailAsync(friendId));

        await ownerClient.DeleteAsync($"/api/deadlines/{deadline.Id}");

        Assert.Empty(await GetSharedWithMeAsync(friendClient));
    }


    [Fact]
    public async Task InvalidSharesAreRejected()
    {
        var (ownerClient, ownerId) = await factory.CreateSignedInClientAsync();
        var deadline = await CreateDeadlineAsync(ownerClient);

        var unknownEmail = await ShareAsync(ownerClient, deadline.Id, "khong-ton-tai@example.com");
        var self = await ShareAsync(ownerClient, deadline.Id, await GetEmailAsync(ownerId));

        Assert.Equal(HttpStatusCode.BadRequest, unknownEmail.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, self.StatusCode);
    }


    [Fact]
    public async Task FriendIsNotifiedWhenOwnerEditsSharedDeadline()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (_, friendId) = await factory.CreateSignedInClientAsync();

        var deadline = await CreateDeadlineAsync(ownerClient);
        await ShareAsync(ownerClient, deadline.Id, await GetEmailAsync(friendId));

        var notifier = factory.Services.GetRequiredService<ChangeNotifier>();
        var (listenerId, reader) = notifier.Subscribe(friendId);

        try
        {
            await ownerClient.PostAsync($"/api/deadlines/{deadline.Id}/complete", null);

            Assert.True(reader.TryRead(out var changeType));
            Assert.Equal("shared", changeType);
        }
        finally
        {
            notifier.Unsubscribe(friendId, listenerId);
        }
    }
}
