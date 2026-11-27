namespace BugTracker.Models;

public class User
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    /// <summary>Тестировщик | Менеджер | Разработчик (роли с Cacoo как поле, без отдельных таблиц)</summary>
    public string Role { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;

    public List<ProjectMember> ProjectMemberships { get; set; } = new();
}
