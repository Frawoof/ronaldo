using System.Net;
using System.Net.Http.Json;
using Ronaldo.Api.Contracts;

namespace Ronaldo.Api.Tests;

public class DeadlineApiTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static SaveDeadlineRequest NewRequest(string title = "Nộp báo cáo") =>
        new(title, DateTimeOffset.UtcNow.AddDays(1), "ghi chú", "https://drive.google.com/abc");


    // ---------- Bảo mật: không ai đụng được vào dữ liệu của người khác ----------

    [Fact]
    public async Task OtherUserCannotReadChangeOrDeleteMyDeadline()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var createResponse = await ownerClient.PostAsJsonAsync("/api/deadlines", NewRequest("Bí mật của tôi"));
        var created = await createResponse.Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options);
        var deadlineUrl = $"/api/deadlines/{created!.Id}";


        // Người lạ không thấy trong danh sách
        var strangerList = await strangerClient.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        Assert.DoesNotContain(strangerList!, d => d.Id == created.Id);

        // Người lạ sửa / đánh dấu xong / xóa đều nhận 404, như thể deadline không tồn tại
        var updateResponse = await strangerClient.PutAsJsonAsync(deadlineUrl, NewRequest("Bị sửa"));
        var completeResponse = await strangerClient.PostAsync($"{deadlineUrl}/complete", null);
        var deleteResponse = await strangerClient.DeleteAsync(deadlineUrl);

        Assert.Equal(HttpStatusCode.NotFound, updateResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, completeResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, deleteResponse.StatusCode);


        // Dữ liệu của chủ vẫn nguyên vẹn
        var ownerList = await ownerClient.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        var stillThere = Assert.Single(ownerList!, d => d.Id == created.Id);

        Assert.Equal("Bí mật của tôi", stillThere.Title);
        Assert.Null(stillThere.CompletedAt);
        Assert.Null(stillThere.DeletedAt);
    }


    [Fact]
    public async Task OtherUserCannotRestoreOrPermanentlyDeleteMyTrash()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var created = await (await ownerClient.PostAsJsonAsync("/api/deadlines", NewRequest()))
            .Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options);

        await ownerClient.DeleteAsync($"/api/deadlines/{created!.Id}");


        var strangerTrash = await strangerClient.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines?trash=true", ApiJson.Options);
        var restoreResponse = await strangerClient.PostAsync($"/api/deadlines/{created.Id}/restore", null);
        var purgeResponse = await strangerClient.DeleteAsync($"/api/deadlines/{created.Id}/permanent");

        Assert.Empty(strangerTrash!);
        Assert.Equal(HttpStatusCode.NotFound, restoreResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, purgeResponse.StatusCode);
    }


    [Fact]
    public async Task UserIdSentInBodyIsIgnored()
    {
        var (attackerClient, attackerId) = await factory.CreateSignedInClientAsync();
        var (victimClient, victimId) = await factory.CreateSignedInClientAsync();

        // Cố tình gửi kèm userId của người khác
        var body = new
        {
            title = "Cài vào tài khoản người khác",
            dueAt = DateTimeOffset.UtcNow.AddDays(1),
            userId = victimId,
        };

        var response = await attackerClient.PostAsJsonAsync("/api/deadlines", body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var victimList = await victimClient.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        var attackerList = await attackerClient.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);

        Assert.DoesNotContain(victimList!, d => d.Title == body.title);
        Assert.Contains(attackerList!, d => d.Title == body.title);
        Assert.NotEqual(attackerId, victimId);
    }


    [Fact]
    public async Task WriteRequestWithoutCsrfHeaderIsRejected()
    {
        var (client, _) = await factory.CreateSignedInClientAsync(withCsrfHeader: false);

        var response = await client.PostAsJsonAsync("/api/deadlines", NewRequest());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }


    [Fact]
    public async Task RequestWithoutLoginGets401()
    {
        var anonymousClient = factory.CreateClient();

        var response = await anonymousClient.GetAsync("/api/deadlines");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }


    // ---------- Kiểm tra dữ liệu đầu vào ----------

    [Theory]
    [InlineData("", "https://ok.com")]
    [InlineData("Tên hợp lệ", "javascript:alert(1)")]
    [InlineData("Tên hợp lệ", "http://khong-phai-https.com")]
    public async Task InvalidInputIsRejected(string title, string link)
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var request = new SaveDeadlineRequest(title, DateTimeOffset.UtcNow.AddDays(1), null, link);
        var response = await client.PostAsJsonAsync("/api/deadlines", request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }


    // ---------- Luồng chính: thêm → xong → thùng rác → khôi phục → xóa hẳn ----------

    [Fact]
    public async Task FullLifecycleWorks()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var created = await (await client.PostAsJsonAsync("/api/deadlines", NewRequest("Ôn thi")))
            .Content.ReadFromJsonAsync<DeadlineResponse>(ApiJson.Options);
        var url = $"/api/deadlines/{created!.Id}";


        var completed = await (await client.PostAsync($"{url}/complete", null))
            .Content.ReadFromJsonAsync<CompleteDeadlineResponse>(ApiJson.Options);
        Assert.NotNull(completed!.Deadline.CompletedAt);
        Assert.Null(completed.NextOccurrence);


        // Chưa vào thùng rác thì không được xóa hẳn
        var earlyPurge = await client.DeleteAsync($"{url}/permanent");
        Assert.Equal(HttpStatusCode.NotFound, earlyPurge.StatusCode);


        await client.DeleteAsync(url);

        var active = await client.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines", ApiJson.Options);
        var trash = await client.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines?trash=true", ApiJson.Options);
        Assert.DoesNotContain(active!, d => d.Id == created.Id);
        Assert.Contains(trash!, d => d.Id == created.Id);


        var restoreResponse = await client.PostAsync($"{url}/restore", null);
        Assert.Equal(HttpStatusCode.OK, restoreResponse.StatusCode);


        await client.DeleteAsync(url);
        var purgeResponse = await client.DeleteAsync($"{url}/permanent");
        Assert.Equal(HttpStatusCode.NoContent, purgeResponse.StatusCode);

        var trashAfterPurge = await client.GetFromJsonAsync<List<DeadlineResponse>>("/api/deadlines?trash=true", ApiJson.Options);
        Assert.DoesNotContain(trashAfterPurge!, d => d.Id == created.Id);
    }
}
