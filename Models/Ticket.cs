namespace BugTracker.Models;

public class Ticket
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string StepsToReproduce { get; set; } = string.Empty;
    public string ExpectedResult { get; set; } = string.Empty;
    public string ActualResult { get; set; } = string.Empty;
    public string Environment { get; set; } = string.Empty;
    public string Attachments { get; set; } = string.Empty; 

    public string Severity { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public string PriorityReason { get; set; } = string.Empty; 
    public DateTime? Deadline { get; set; } 

    public string Status { get; set; } = "Created";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int ProjectId { get; set; }
    public Project? Project { get; set; }

    public int? AuthorId { get; set; }
    public User? Author { get; set; }

    public int? ReporterId { get; set; }
    public User? Reporter { get; set; }

    public int? AssigneeId { get; set; }
    public User? Assignee { get; set; }

    public List<Solution> Solutions { get; set; } = new();
}