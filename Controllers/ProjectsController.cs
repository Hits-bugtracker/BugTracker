using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using BugTracker.Data;
using BugTracker.DTOs;
using BugTracker.Models;
using BugTracker.Services;

namespace BugTracker.Controllers;

[Authorize]
[Route("api/[controller]")]
[ApiController]
public class ProjectsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IProjectAccessService _projectAccess;

    public ProjectsController(AppDbContext context, IProjectAccessService projectAccess)
    {
        _context = context;
        _projectAccess = projectAccess;
    }

    private int? CurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }

    private IQueryable<Project> ProjectsQuery() =>
        _context.Projects
            .Include(p => p.Members).ThenInclude(m => m.User);

    private static bool TryGetRoleMasks(
        IEnumerable<ProjectMemberInputDto>? members,
        int currentUserId,
        bool currentUserIsLead,
        out Dictionary<int, string> roleMasks,
        out string? error)
    {
        roleMasks = new Dictionary<int, string>();
        error = null;

        foreach (var member in members ?? Enumerable.Empty<ProjectMemberInputDto>())
        {
            if (member.UserId <= 0)
            {
                error = "Некорректный идентификатор участника";
                return false;
            }

            if (roleMasks.ContainsKey(member.UserId))
            {
                error = $"Пользователь {member.UserId} указан несколько раз";
                return false;
            }

            if (!ProjectRoleMask.TryToMask(member.Roles, out var mask))
            {
                error = "Допустимые роли: lead, tester, developer";
                return false;
            }

            roleMasks.Add(member.UserId, mask);
        }

        if (!roleMasks.ContainsKey(currentUserId))
            roleMasks.Add(currentUserId, "000");

        if (currentUserIsLead)
        {
            var creatorRoles = ProjectRoleMask.Parse(roleMasks[currentUserId]) | ProjectRole.Lead;
            roleMasks[currentUserId] = ProjectRoleMask.ToMask(creatorRoles);
        }

        if (roleMasks.Values.Count(mask => ProjectRoleMask.HasRole(mask, ProjectRole.Lead)) != 1)
        {
            error = "В проекте должен быть только один лид";
            return false;
        }

        return true;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ProjectDto>>> GetProjects()
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var projects = await ProjectsQuery()
            .Where(p => p.Members.Any(m => m.UserId == uid))
            .OrderBy(p => p.Name)
            .ToListAsync();

        return Ok(projects.Select(p => p.ToDto(uid.Value)).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProjectDto>> GetProject(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!project.Members.Any(m => m.UserId == uid))
            return Forbid();

        return Ok(project.ToDto(uid.Value));
    }

    [HttpPost]
    public async Task<ActionResult<ProjectDto>> CreateProject([FromBody] CreateProjectDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return BadRequest(new { message = "Название проекта обязательно" });

        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();
        if (!TryGetRoleMasks(dto.Members, uid.Value, true, out var roleMasks, out var roleError))
            return BadRequest(new { message = roleError });

        var project = new Project
        {
            Name = dto.Name.Trim(),
            Description = (dto.Description ?? "").Trim(),
            Repo = (dto.Repo ?? "").Trim(),
            Link = (dto.Link ?? "").Trim(),
        };

        var validIds = await _context.Users
            .Where(u => roleMasks.Keys.Contains(u.Id))
            .Select(u => u.Id)
            .ToListAsync();
        if (validIds.Count != roleMasks.Count)
            return BadRequest(new { message = "Один или несколько участников не найдены" });

        foreach (var userId in validIds)
        {
            project.Members.Add(new ProjectMember
            {
                UserId = userId,
                Roles = roleMasks[userId]
            });
        }

        _context.Projects.Add(project);
        await _context.SaveChangesAsync();

        var created = await ProjectsQuery().FirstAsync(p => p.Id == project.Id);
        return CreatedAtAction(nameof(GetProject), new { id = project.Id }, created.ToDto(uid.Value));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ProjectDto>> UpdateProject(int id, [FromBody] CreateProjectDto dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!await _projectAccess.HasRoleAsync(id, uid.Value, ProjectRole.Lead))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида в этом проекте" });

        if (string.IsNullOrWhiteSpace(dto.Name))
            return BadRequest(new { message = "Название проекта обязательно" });

        project.Name = dto.Name.Trim();
        project.Description = (dto.Description ?? "").Trim();
        project.Repo = (dto.Repo ?? "").Trim();
        project.Link = (dto.Link ?? "").Trim();

        if (dto.Members is not null)
        {
            if (!TryGetRoleMasks(dto.Members, uid.Value, false, out var roleMasks, out var roleError))
                return BadRequest(new { message = roleError });

            var validIds = await _context.Users
                .Where(u => roleMasks.Keys.Contains(u.Id))
                .Select(u => u.Id)
                .ToListAsync();
            if (validIds.Count != roleMasks.Count)
                return BadRequest(new { message = "Один или несколько участников не найдены" });

            var toRemove = project.Members.Where(m => !validIds.Contains(m.UserId)).ToList();
            foreach (var member in toRemove)
                _context.ProjectMembers.Remove(member);

            var existing = project.Members.Select(m => m.UserId).ToHashSet();
            foreach (var member in project.Members)
            {
                if (roleMasks.TryGetValue(member.UserId, out var mask))
                    member.Roles = mask;
            }

            foreach (var userId in validIds.Where(userId => !existing.Contains(userId)))
            {
                project.Members.Add(new ProjectMember
                {
                    ProjectId = project.Id,
                    UserId = userId,
                    Roles = roleMasks[userId]
                });
            }
        }

        await _context.SaveChangesAsync();
        var updated = await ProjectsQuery().FirstAsync(p => p.Id == project.Id);
        return Ok(updated.ToDto(uid.Value));
    }

    [HttpPut("{id:int}/archive")]
    public async Task<ActionResult<ProjectDto>> ArchiveProject(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!await _projectAccess.HasRoleAsync(id, uid.Value, ProjectRole.Lead))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида в этом проекте" });

        project.IsArchived = !project.IsArchived;
        await _context.SaveChangesAsync();
        return Ok(project.ToDto(uid.Value));
    }

    [HttpPost("{id:int}/members/{userId:int}")]
    public async Task<ActionResult<ProjectMemberDto>> AddMember(
        int id,
        int userId,
        [FromBody] UpdateProjectMemberDto dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!await _projectAccess.HasRoleAsync(id, uid.Value, ProjectRole.Lead))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида в этом проекте" });

        var user = await _context.Users.FindAsync(userId);
        if (user is null) return NotFound(new { message = "Пользователь не найден" });

        if (project.Members.Any(m => m.UserId == userId))
            return Conflict(new { message = "Пользователь уже участник проекта" });

        if (!ProjectRoleMask.TryToMask(dto.Roles, out var mask))
            return BadRequest(new { message = "Допустимые роли: lead, tester, developer" });

        if (ProjectRoleMask.HasRole(mask, ProjectRole.Lead)
            && project.Members.Any(m => ProjectRoleMask.HasRole(m.Roles, ProjectRole.Lead)))
        {
            return BadRequest(new { message = "В проекте уже есть лид" });
        }

        var member = new ProjectMember
        {
            ProjectId = id,
            UserId = userId,
            Roles = mask,
            User = user
        };
        _context.ProjectMembers.Add(member);
        await _context.SaveChangesAsync();
        return Ok(member.ToDto());
    }

    [HttpDelete("{id:int}/members/{userId:int}")]
    public async Task<IActionResult> RemoveMember(int id, int userId)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!await _projectAccess.HasRoleAsync(id, uid.Value, ProjectRole.Lead))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида в этом проекте" });

        if (userId == uid)
            return BadRequest(new { message = "Нельзя удалить себя из проекта" });

        var member = await _context.ProjectMembers.FindAsync(id, userId);
        if (member is null) return NotFound(new { message = "Участник не найден" });

        _context.ProjectMembers.Remove(member);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}
