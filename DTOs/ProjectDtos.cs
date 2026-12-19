namespace BugTracker.DTOs;

public class ProjectDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Repo { get; set; } = string.Empty;
    public string Link { get; set; } = string.Empty;
    public bool IsArchived { get; set; }
    public DateTime CreatedAt { get; set; }
    public string[] MyRoles { get; set; } = Array.Empty<string>();
    public List<ProjectMemberDto> Members { get; set; } = new();
}

public class ProjectMemberDto
{
    public int ProjectId { get; set; }
    public int UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string[] Roles { get; set; } = Array.Empty<string>();
}

public class ProjectMemberInputDto
{
    public int UserId { get; set; }
    public string[] Roles { get; set; } = Array.Empty<string>();
}

public class UpdateProjectMemberDto
{
    public string[] Roles { get; set; } = Array.Empty<string>();
}
