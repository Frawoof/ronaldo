namespace Ronaldo.Api.Models;

/// <summary>
/// Một bước nhỏ trong deadline lớn. Lưu chung trong cột JSON của Deadline.
/// </summary>
public class ChecklistItem
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Title { get; set; } = "";

    public bool IsDone { get; set; }
}
