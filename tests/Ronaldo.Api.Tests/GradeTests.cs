using System.Net;
using System.Net.Http.Json;
using Ronaldo.Api.Contracts;

namespace Ronaldo.Api.Tests;

public class GradeTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static async Task<TagResponse> CreateTagAsync(HttpClient client, string name = "Môn A")
    {
        var response = await client.PostAsJsonAsync("/api/tags", new SaveTagRequest(name, "#3b82f6"), ApiJson.Options);
        response.EnsureSuccessStatusCode();

        return (await response.Content.ReadFromJsonAsync<TagResponse>(ApiJson.Options))!;
    }


    private static Task<HttpResponseMessage> SaveGradesAsync(
        HttpClient client, Guid tagId, decimal? targetScore, params GradeItemRequest[] grades)
    {
        return client.PutAsJsonAsync($"/api/tags/{tagId}/grades", new SaveGradesRequest([.. grades], targetScore), ApiJson.Options);
    }


    private static async Task<TagResponse> GetOnlyTagAsync(HttpClient client)
    {
        return Assert.Single((await client.GetFromJsonAsync<List<TagResponse>>("/api/tags", ApiJson.Options))!);
    }


    [Fact]
    public async Task OtherUserCannotSeeOrChangeMyGrades()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var tag = await CreateTagAsync(ownerClient);
        await SaveGradesAsync(ownerClient, tag.Id, 8, new GradeItemRequest(null, "Giữa kỳ", 40, 7));

        var response = await SaveGradesAsync(strangerClient, tag.Id, 1);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(7, Assert.Single((await GetOnlyTagAsync(ownerClient)).Grades).Score);
    }


    [Fact]
    public async Task GradesAreSavedAndKeptWhenTagIsRenamed()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var tag = await CreateTagAsync(client);

        Assert.Empty(tag.Grades);
        Assert.Null(tag.TargetScore);


        var saved = await SaveGradesAsync(client, tag.Id, 8,
            new GradeItemRequest(null, " Giữa kỳ ", 40, 7.25m),
            new GradeItemRequest(null, "Cuối kỳ", 60, null));

        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        await client.PutAsJsonAsync($"/api/tags/{tag.Id}", new SaveTagRequest("Tên mới", "#22c55e"), ApiJson.Options);
        var renamed = await GetOnlyTagAsync(client);

        Assert.Equal("Tên mới", renamed.Name);
        Assert.Equal(8, renamed.TargetScore);
        Assert.Equal(["Giữa kỳ", "Cuối kỳ"], renamed.Grades.Select(g => g.Name));
        Assert.Equal([40m, 60m], renamed.Grades.Select(g => g.Weight));
        Assert.Equal([7.25m, null], renamed.Grades.Select(g => g.Score));


        // Lưu danh sách rỗng = xóa bảng điểm
        await SaveGradesAsync(client, tag.Id, null);
        var cleared = await GetOnlyTagAsync(client);

        Assert.Empty(cleared.Grades);
        Assert.Null(cleared.TargetScore);
    }


    [Fact]
    public async Task InvalidGradesAreRejected()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var tag = await CreateTagAsync(client);

        GradeItemRequest[] invalidItems =
        [
            new(null, "  ", 40, null),
            new(null, "Giữa kỳ", 0, null),
            new(null, "Giữa kỳ", 101, null),
            new(null, "Giữa kỳ", 40, 10.5m),
            new(null, "Giữa kỳ", 40, -1),
        ];

        foreach (var item in invalidItems)
        {
            var response = await SaveGradesAsync(client, tag.Id, null, item);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        var badTarget = await SaveGradesAsync(client, tag.Id, 11, new GradeItemRequest(null, "Giữa kỳ", 40, null));

        Assert.Equal(HttpStatusCode.BadRequest, badTarget.StatusCode);
        Assert.Empty((await GetOnlyTagAsync(client)).Grades);
    }
}
