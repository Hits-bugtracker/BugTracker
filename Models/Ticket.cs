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
    /// <summary>Low | Normal | High | Urgent (Cacoo: Низкий/Обычный/Высокий/Срочный)</summary>
    public string Priority { get; set; } = string.Empty;
    public string PriorityReason { get; set; } = string.Empty;
    public DateTime? Deadline { get; set; }

    /// <summary>Created | Assigned | InProgress | OnReview | Rework | Closed</summary>
    public string Status { get; set; } = "Created";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int ProjectId { get; set; }
    public Project? Project { get; set; }

    /// <summary>автор — тестировщик, кто создал тикет (1)</summary>
    public int AuthorId { get; set; }
    public User Author { get; set; }

    /// <summary>автор назначений — менеджер, назначивший исполнителя (0..1)</summary>
    public int? AssignerId { get; set; }
    public User? Assigner { get; set; }

    /// <summary>исполнитель - разработчик (0..1)</summary>
    public int? AssigneeId { get; set; }
    public User? Assignee { get; set; }

    public List<Solution> Solutions { get; set; } = new();
    public List<TicketAuditLog> AuditLogs { get; set; } = new();
    public List<TicketAttachment> Files { get; set; } = new();
}
