using System.Net;
using System.Net.Http.Json;
using Ronaldo.Api.Contracts;

namespace Ronaldo.Api.Tests;

public class NoteTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static async Task<TagResponse> CreateTagAsync(HttpClient client, string name)
    {
        var response = await client.PostAsJsonAsync("/api/tags", new SaveTagRequest(name, "#3b82f6"), ApiJson.Options);
        response.EnsureSuccessStatusCode();

        return (await response.Content.ReadFromJsonAsync<TagResponse>(ApiJson.Options))!;
    }


    private static async Task<NoteResponse> CreateNoteAsync(HttpClient client, string title, Guid? tagId = null)
    {
        var response = await client.PostAsJsonAsync("/api/notes", new SaveNoteRequest(title, "Tính điểm: B × C", tagId), ApiJson.Options);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        return (await response.Content.ReadFromJsonAsync<NoteResponse>(ApiJson.Options))!;
    }


    private static async Task<List<NoteResponse>> GetNotesAsync(HttpClient client)
    {
        return (await client.GetFromJsonAsync<List<NoteResponse>>("/api/notes", ApiJson.Options))!;
    }


    private static async Task<List<NoteResponse>> GetTrashedNotesAsync(HttpClient client)
    {
        return (await client.GetFromJsonAsync<List<NoteResponse>>("/api/notes?trash=true", ApiJson.Options))!;
    }


    // ---------- Bảo mật ----------

    [Fact]
    public async Task OtherUserCannotSeeOrTouchMyNote()
    {
        var (ownerClient, _) = await factory.CreateSignedInClientAsync();
        var (strangerClient, _) = await factory.CreateSignedInClientAsync();

        var tag = await CreateTagAsync(ownerClient, "Môn A");
        var note = await CreateNoteAsync(ownerClient, "Bí mật", tag.Id);
        var noteUrl = $"/api/notes/{note.Id}";
        var before = Assert.Single(await GetNotesAsync(ownerClient));


        Assert.Empty(await GetNotesAsync(strangerClient));

        var update = await strangerClient.PutAsJsonAsync(noteUrl, new SaveNoteRequest("Bị sửa", ""), ApiJson.Options);
        var pin = await strangerClient.PutAsJsonAsync($"{noteUrl}/pin", new PinNoteRequest(true), ApiJson.Options);
        var delete = await strangerClient.DeleteAsync(noteUrl);

        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, pin.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);


        // Sắp xếp bằng id của người khác thì bị bỏ qua; gắn note vào môn của người khác thì bị từ chối
        await strangerClient.PutAsJsonAsync("/api/notes/order", new ReorderNotesRequest([note.Id]), ApiJson.Options);
        var borrowTag = await strangerClient.PostAsJsonAsync("/api/notes", new SaveNoteRequest("Mượn môn", "", tag.Id), ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, borrowTag.StatusCode);
        Assert.Equivalent(before, Assert.Single(await GetNotesAsync(ownerClient)), strict: true);


        // Chủ xóa rồi thì người lạ cũng không thấy trong thùng rác, không khôi phục hay xóa hẳn được
        await ownerClient.DeleteAsync(noteUrl);
        Assert.Empty(await GetTrashedNotesAsync(strangerClient));

        var restore = await strangerClient.PostAsync($"{noteUrl}/restore", null);
        var deletePermanently = await strangerClient.DeleteAsync($"{noteUrl}/permanent");

        Assert.Equal(HttpStatusCode.NotFound, restore.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, deletePermanently.StatusCode);
        Assert.Empty(await GetNotesAsync(ownerClient));
        Assert.Single(await GetTrashedNotesAsync(ownerClient));
    }


    // ---------- Thêm / sửa / xóa ----------

    [Fact]
    public async Task NoteNeedsTitleOrContent()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var empty = await client.PostAsJsonAsync("/api/notes", new SaveNoteRequest("  ", null), ApiJson.Options);
        var tooLong = await client.PostAsJsonAsync("/api/notes", new SaveNoteRequest(new string('a', 121), null), ApiJson.Options);
        var onlyContent = await client.PostAsJsonAsync("/api/notes", new SaveNoteRequest(null, " B × C "), ApiJson.Options);

        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
        Assert.Equal(HttpStatusCode.Created, onlyContent.StatusCode);
        Assert.Equal("B × C", Assert.Single(await GetNotesAsync(client)).Content);
    }


    [Fact]
    public async Task EditingChangesUpdatedTimeButPinningDoesNot()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(client, "Cách tính điểm");

        await client.PutAsJsonAsync($"/api/notes/{note.Id}/pin", new PinNoteRequest(true), ApiJson.Options);
        var pinned = Assert.Single(await GetNotesAsync(client));

        Assert.True(pinned.IsPinned);
        Assert.Equal(note.UpdatedAt, pinned.UpdatedAt, TimeSpan.FromMilliseconds(1));


        await client.PutAsJsonAsync($"/api/notes/{note.Id}", new SaveNoteRequest("Cách tính điểm", "B × 0.4 + C × 0.6"), ApiJson.Options);
        var edited = Assert.Single(await GetNotesAsync(client));

        // Sửa chữ thì vẫn giữ ghim
        Assert.True(edited.IsPinned);
        Assert.Equal("B × 0.4 + C × 0.6", edited.Content);
        Assert.True(edited.UpdatedAt > pinned.UpdatedAt);
    }


    [Fact]
    public async Task DeletedNoteCanBeRestoredUnchanged()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(client, "Lỡ tay xóa");
        var before = Assert.Single(await GetNotesAsync(client));

        await client.DeleteAsync($"/api/notes/{note.Id}");
        Assert.Empty(await GetNotesAsync(client));

        await client.PostAsync($"/api/notes/{note.Id}/restore", null);
        Assert.Equivalent(before, Assert.Single(await GetNotesAsync(client)), strict: true);
    }


    [Fact]
    public async Task TrashShowsDeletedNotesUntilRestoredOrDeletedPermanently()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var first = await CreateNoteAsync(client, "Xóa trước");
        var second = await CreateNoteAsync(client, "Xóa sau");
        await CreateNoteAsync(client, "Còn dùng");

        // Chưa vào thùng rác thì không xóa hẳn được
        var tooEarly = await client.DeleteAsync($"/api/notes/{first.Id}/permanent");
        Assert.Equal(HttpStatusCode.NotFound, tooEarly.StatusCode);


        await client.DeleteAsync($"/api/notes/{first.Id}");
        await client.DeleteAsync($"/api/notes/{second.Id}");

        var trash = await GetTrashedNotesAsync(client);
        Assert.Equal(["Xóa sau", "Xóa trước"], trash.Select(n => n.Title));
        Assert.All(trash, n => Assert.NotNull(n.DeletedAt));


        await client.PostAsync($"/api/notes/{first.Id}/restore", null);
        var deletePermanently = await client.DeleteAsync($"/api/notes/{second.Id}/permanent");

        Assert.Equal(HttpStatusCode.NoContent, deletePermanently.StatusCode);
        Assert.Empty(await GetTrashedNotesAsync(client));
        Assert.Equal(["Còn dùng", "Xóa trước"], (await GetNotesAsync(client)).Select(n => n.Title));

        var restoreGone = await client.PostAsync($"/api/notes/{second.Id}/restore", null);
        Assert.Equal(HttpStatusCode.NotFound, restoreGone.StatusCode);
    }


    [Fact]
    public async Task TrashedNoteOfDeletedTagIsRestoredToGeneralGroup()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var tag = await CreateTagAsync(client, "Môn A");
        var note = await CreateNoteAsync(client, "Cách tính điểm", tag.Id);

        await client.DeleteAsync($"/api/notes/{note.Id}");
        await client.DeleteAsync($"/api/tags/{tag.Id}");
        await client.PostAsync($"/api/notes/{note.Id}/restore", null);

        Assert.Null(Assert.Single(await GetNotesAsync(client)).TagId);
    }


    // ---------- Sắp xếp, môn ----------

    [Fact]
    public async Task NewNoteComesFirstAndDraggedOrderIsKept()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var first = await CreateNoteAsync(client, "Một");
        var second = await CreateNoteAsync(client, "Hai");
        var third = await CreateNoteAsync(client, "Ba");

        Assert.Equal(["Ba", "Hai", "Một"], (await GetNotesAsync(client)).Select(n => n.Title));


        var reorder = await client.PutAsJsonAsync("/api/notes/order", new ReorderNotesRequest([second.Id, first.Id, third.Id]), ApiJson.Options);
        Assert.Equal(HttpStatusCode.NoContent, reorder.StatusCode);
        Assert.Equal(["Hai", "Một", "Ba"], (await GetNotesAsync(client)).Select(n => n.Title));


        await CreateNoteAsync(client, "Bốn");
        Assert.Equal(["Bốn", "Hai", "Một", "Ba"], (await GetNotesAsync(client)).Select(n => n.Title));
    }


    [Fact]
    public async Task DeletingTagMovesNotesToGeneralGroup()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();

        var tag = await CreateTagAsync(client, "Môn A");
        var note = await CreateNoteAsync(client, "Cách tính điểm", tag.Id);
        Assert.Equal(tag.Id, note.TagId);

        await client.DeleteAsync($"/api/tags/{tag.Id}");

        var stillThere = Assert.Single(await GetNotesAsync(client));
        Assert.Equal(note.Id, stillThere.Id);
        Assert.Null(stillThere.TagId);
    }
}
