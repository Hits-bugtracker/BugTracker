namespace BugTracker.DTOs;

public class TicketDto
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
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int ProjectId { get; set; }
    public ProjectSummaryDto? Project { get; set; }
    public int AuthorId { get; set; }
    public UserDto? Author { get; set; }
    public int? AssignerId { get; set; }
    public UserDto? Assigner { get; set; }
    public int? AssigneeId { get; set; }
    public UserDto? Assignee { get; set; }
    public List<SolutionDto> Solutions { get; set; } = new();
    public List<TicketAuditLogDto> AuditLogs { get; set; } = new();
    public List<TicketAttachmentDto> Files { get; set; } = new();
}

public class ProjectSummaryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Repo { get; set; } = string.Empty;
    public string Link { get; set; } = string.Empty;
    public bool IsArchived { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class SolutionDto
{
    public int Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public string CommitLink { get; set; } = string.Empty;
    public string Release { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int TicketId { get; set; }
    public int? AuthorId { get; set; }
    public UserDto? Author { get; set; }
}

public class TicketAuditLogDto
{
    public int Id { get; set; }
    public int TicketId { get; set; }
    public int? ActorId { get; set; }
    public UserDto? Actor { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Details { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public List<TicketAttachmentDto> Attachments { get; set; } = new();
}
