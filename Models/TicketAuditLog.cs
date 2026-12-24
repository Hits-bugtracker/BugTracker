namespace BugTracker.Models;

/// <summary>Журнал действий по тикету: кто назначил, закрыл и т.д.</summary>
public class TicketAuditLog
{
    public int Id { get; set; }
    public int TicketId { get; set; }
    public Ticket? Ticket { get; set; }

    public int? ActorId { get; set; }
    public User? Actor { get; set; }

    /// <summary>Created | Assigned | Started | SolutionSubmitted | Closed | Reworked</summary>
    public string Action { get; set; } = string.Empty;
    public string Details { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<TicketAttachment> Attachments { get; set; } = new();
}
