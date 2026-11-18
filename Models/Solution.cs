namespace BugTracker.Models;

public class Solution
{
    public int Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public string CommitLink { get; set; } = string.Empty;
    public string Release { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int TicketId { get; set; }
    public Ticket? Ticket { get; set; }

    public int? AuthorId { get; set; }
    public User? Author { get; set; }
}