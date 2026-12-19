namespace BugTracker.Models;

/// <summary>Участник проекта (Cacoo: Project *—* User / добавитьУчастника).</summary>
public class ProjectMember
{
    public int ProjectId { get; set; }
    public Project? Project { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    public string Roles { get; set; } = "000";
}
