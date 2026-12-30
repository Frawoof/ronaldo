using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Tests;

public class NoteFileTests(RonaldoApiFactory factory) : IClassFixture<RonaldoApiFactory>
{
    private static async Task<NoteResponse> CreateNoteAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/notes", new SaveNoteRequest("Tài liệu", ""), ApiJson.Options);

        return (await response.Content.ReadFromJsonAsync<NoteResponse>(ApiJson.Options))!;
    }


    private static Task<HttpResponseMessage> UploadAsync(HttpClient client, Guid noteId, string name, byte[] bytes)
    {
        return client.PostAsync($"/api/notes/{noteId}/files?name={Uri.EscapeDataString(name)}", new ByteArrayContent(bytes));
    }


    private static async Task<NoteFileResponse> UploadOkAsync(HttpClient client, Guid noteId, string name, byte[] bytes)
    {
        var response = await UploadAsync(client, noteId, name, bytes);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        return (await response.Content.ReadFromJsonAsync<NoteResponse>(ApiJson.Options))!.Files[^1];
    }


    [Fact]
    public async Task FileIsStoredIntactAndDownloadedAsAttachment()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(client);
        byte[] bytes = [0, 1, 2, 255, 13, 10];

        var file = await UploadOkAsync(client, note.Id, @"C:\tạm\Đề cương.docx", bytes);
        Assert.Equal("Đề cương.docx", file.Name);

        var download = await client.GetAsync($"/api/notes/{note.Id}/files/{file.Id}");
        Assert.Equal(bytes, await download.Content.ReadAsByteArrayAsync());
        Assert.Equal("attachment", download.Content.Headers.ContentDisposition!.DispositionType);
        Assert.Equal("Đề cương.docx", download.Content.Headers.ContentDisposition.FileNameStar);


        // Sửa chữ không làm mất file; danh sách note có kèm thông tin file
        await client.PutAsJsonAsync($"/api/notes/{note.Id}", new SaveNoteRequest("Tên mới", ""), ApiJson.Options);
        var notes = await client.GetFromJsonAsync<List<NoteResponse>>("/api/notes", ApiJson.Options);
        Assert.Equal(file, Assert.Single(Assert.Single(notes!).Files));


        await client.DeleteAsync($"/api/notes/{note.Id}/files/{file.Id}");
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/notes/{note.Id}/files/{file.Id}")).StatusCode);
    }


    [Fact]
    public async Task OtherUserCannotReachMyFiles()
    {
        var (owner, _) = await factory.CreateSignedInClientAsync();
        var (stranger, _) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(owner);
        var strangerNote = await CreateNoteAsync(stranger);
        var file = await UploadOkAsync(owner, note.Id, "diem.xlsx", [1]);

        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/notes/{note.Id}/files/{file.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/notes/{strangerNote.Id}/files/{file.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/api/notes/{note.Id}/files/{file.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await UploadAsync(stranger, note.Id, "a.txt", [1])).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync($"/api/notes/{note.Id}/files/{file.Id}")).StatusCode);

        // Chưa đăng nhập
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync($"/api/notes/{note.Id}/files/{file.Id}")).StatusCode);
    }


    [Fact]
    public async Task BadFilesAreRejected()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(client);

        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(client, note.Id, "trang.html", [1])).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(client, note.Id, "khong-duoi", [1])).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(client, note.Id, "trong.txt", [])).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(client, note.Id, "to.pdf", new byte[NoteFileRules.maxFileBytes + 1])).StatusCode);

        for (var i = 0; i < NoteFileRules.maxFilesPerNote; i++)
        {
            await UploadOkAsync(client, note.Id, $"{i}.txt", [1]);
        }

        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(client, note.Id, "du.txt", [1])).StatusCode);
    }


    [Fact]
    public async Task UserQuotaIsEnforced()
    {
        var (client, userId) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(client);
        var file = await UploadOkAsync(client, note.Id, "a.txt", [1]);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.NoteFiles.IgnoreQueryFilters().Where(f => f.Id == file.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(f => f.SizeBytes, (int)NoteFileRules.maxBytesPerUser));

        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(client, note.Id, "b.txt", [1])).StatusCode);
    }


    [Fact]
    public async Task TrashKeepsFilesAndPermanentDeleteRemovesThem()
    {
        var (client, _) = await factory.CreateSignedInClientAsync();
        var note = await CreateNoteAsync(client);
        var file = await UploadOkAsync(client, note.Id, "anh.png", [1, 2]);

        await client.DeleteAsync($"/api/notes/{note.Id}");
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/notes/{note.Id}/files/{file.Id}")).StatusCode);

        await client.DeleteAsync($"/api/notes/{note.Id}/permanent");

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.False(await db.Set<Models.NoteFileContent>().IgnoreQueryFilters().AnyAsync(c => c.FileId == file.Id));
    }
}
