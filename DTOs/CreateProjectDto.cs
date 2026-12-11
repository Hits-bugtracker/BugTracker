namespace BugTracker.DTOs;

public class CreateProjectDto
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int[]? MemberIds { get; set; }
}
