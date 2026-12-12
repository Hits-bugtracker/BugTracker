namespace BugTracker.Models;

public class Project
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    /// <summary>Ссылка на git-репозиторий</summary>
    public string Repo { get; set; } = string.Empty;
    /// <summary>Дополнительная ссылка (доска, доки и т.п.)</summary>
    public string Link { get; set; } = string.Empty;
    /// <summary>false = Активный, true = Архивный (Cacoo <<Enum>> Состояние)</summary>
    public bool IsArchived { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Ticket> Tickets { get; set; } = new();
    public List<ProjectMember> Members { get; set; } = new();
}
