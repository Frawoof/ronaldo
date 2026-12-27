using Microsoft.EntityFrameworkCore;
using Ronaldo.Api.Auth;
using Ronaldo.Api.Contracts;
using Ronaldo.Api.Data;
using Ronaldo.Api.Models;

namespace Ronaldo.Api.Endpoints;

/// <summary>
/// API quản lý tag / môn học. db.Tags tự lọc theo user đang đăng nhập.
/// </summary>
public static class TagEndpoints
{
    private const int maxTagsPerUser = 50;


    public static RouteGroupBuilder MapTagEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/tags");

        group.MapGet("/", GetTags);
        group.MapPost("/", CreateTag);
        group.MapPut("/{id:guid}", UpdateTag);
        group.MapPut("/{id:guid}/grades", SaveGrades);
        group.MapDelete("/{id:guid}", DeleteTag);

        return group;
    }


    private static async Task<IResult> GetTags(AppDbContext db)
    {
        var tags = await db.Tags.OrderBy(t => t.Name).ToListAsync();

        return Results.Ok(tags.Select(TagResponse.FromEntity));
    }


    private static async Task<IResult> CreateTag(SaveTagRequest request, AppDbContext db, ICurrentUser currentUser)
    {
        var errors = SaveTagRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        if (await db.Tags.CountAsync() >= maxTagsPerUser)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["name"] = [$"Tối đa {maxTagsPerUser} tag."],
            });
        }

        var name = request.Name.Trim();

        if (await IsNameTaken(db, name, exceptId: null))
        {
            return NameTakenProblem();
        }

        var tag = new Tag
        {
            UserId = currentUser.UserId,
            Name = name,
            Color = request.Color.ToLowerInvariant(),
        };

        db.Tags.Add(tag);
        await db.SaveChangesAsync();

        return Results.Created($"/api/tags/{tag.Id}", TagResponse.FromEntity(tag));
    }


    private static async Task<IResult> UpdateTag(Guid id, SaveTagRequest request, AppDbContext db)
    {
        var errors = SaveTagRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var tag = await db.Tags.SingleOrDefaultAsync(t => t.Id == id);

        if (tag is null)
        {
            return Results.NotFound();
        }

        var name = request.Name.Trim();

        if (await IsNameTaken(db, name, exceptId: id))
        {
            return NameTakenProblem();
        }

        tag.Name = name;
        tag.Color = request.Color.ToLowerInvariant();
        await db.SaveChangesAsync();

        return Results.Ok(TagResponse.FromEntity(tag));
    }


    /// <summary>
    /// Lưu cả bảng điểm của môn (thay bảng cũ). Phép tính điểm làm ở client.
    /// </summary>
    private static async Task<IResult> SaveGrades(Guid id, SaveGradesRequest request, AppDbContext db)
    {
        var errors = SaveGradesRequestValidator.Validate(request);

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        var tag = await db.Tags.SingleOrDefaultAsync(t => t.Id == id);

        if (tag is null)
        {
            return Results.NotFound();
        }

        tag.Grades = (request.Grades ?? [])
            .Select(item => new GradeItem
            {
                Id = item.Id ?? Guid.NewGuid(),
                Name = item.Name!.Trim(),
                Weight = decimal.Round(item.Weight, 2),
                Score = item.Score is null ? null : decimal.Round(item.Score.Value, 2),
            })
            .ToList();

        tag.TargetScore = request.TargetScore is null ? null : decimal.Round(request.TargetScore.Value, 2);
        await db.SaveChangesAsync();

        return Results.Ok(TagResponse.FromEntity(tag));
    }


    /// <summary>
    /// Xóa tag kèm bảng điểm của nó; các deadline và note đang gắn tag này chỉ mất tag (database tự đặt TagId = null).
    /// </summary>
    private static async Task<IResult> DeleteTag(Guid id, AppDbContext db)
    {
        var tag = await db.Tags.SingleOrDefaultAsync(t => t.Id == id);

        if (tag is null)
        {
            return Results.NotFound();
        }

        db.Tags.Remove(tag);
        await db.SaveChangesAsync();

        return Results.NoContent();
    }


    // ---------- Hàm dùng chung ----------

    private static Task<bool> IsNameTaken(AppDbContext db, string name, Guid? exceptId)
    {
        var lowerName = name.ToLower();

        return db.Tags.AnyAsync(t => t.Name.ToLower() == lowerName && t.Id != exceptId);
    }


    private static IResult NameTakenProblem()
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["name"] = ["Đã có tag trùng tên."],
        });
    }
}
