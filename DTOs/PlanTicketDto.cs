namespace BugTracker.DTOs;

public class PlanTicketDto
{
    public string Priority { get; set; } = string.Empty;
    public string PriorityReason { get; set; } = string.Empty;
    public DateTime Deadline { get; set; }
    public int AssigneeId { get; set; }
}