namespace BugTracker.DTOs;

public class CreateSolutionDto
{
    public string Description { get; set; } = string.Empty;
    public string CommitLink { get; set; } = string.Empty;
    public string Release { get; set; } = string.Empty;
}