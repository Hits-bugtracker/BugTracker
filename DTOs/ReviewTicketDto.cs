namespace BugTracker.DTOs;

public class ReviewTicketDto
{
    public bool IsAccepted { get; set; }
    public string Comment { get; set; } = string.Empty;
    public List<IFormFile> Files { get; set; } = new();
}