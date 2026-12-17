using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using BugTracker.Data;
using BugTracker.DTOs;
using BugTracker.Models;

namespace BugTracker.Controllers;

[Authorize]
[Route("api/[controller]")]
[ApiController]
public class ProjectsController : ControllerBase
{
    private readonly AppDbContext _context;

    public ProjectsController(AppDbContext context)
    {
        _context = context;
    }

    private int? CurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }

    private IQueryable<Project> ProjectsQuery() =>
        _context.Projects
            .Include(p => p.Members).ThenInclude(m => m.User);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Project>>> GetProjects()
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        // Только проекты, где текущий пользователь — участник
        var projects = await ProjectsQuery()
            .Where(p => p.Members.Any(m => m.UserId == uid))
            .OrderBy(p => p.Name)
            .ToListAsync();

        return projects;
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Project>> GetProject(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!project.Members.Any(m => m.UserId == uid))
            return Forbid();

        return project;
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPost]
    public async Task<ActionResult<Project>> CreateProject([FromBody] CreateProjectDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return BadRequest(new { message = "Название проекта обязательно" });

        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = new Project
        {
            Name = dto.Name.Trim(),
            Description = (dto.Description ?? "").Trim(),
            Repo = (dto.Repo ?? "").Trim(),
            Link = (dto.Link ?? "").Trim(),
        };

        var memberIds = (dto.MemberIds ?? Array.Empty<int>()).Distinct().ToList();
        if (!memberIds.Contains(uid.Value))
            memberIds.Add(uid.Value);

        var validIds = await _context.Users
            .Where(u => memberIds.Contains(u.Id))
            .Select(u => u.Id)
            .ToListAsync();

        foreach (var userId in validIds)
            project.Members.Add(new ProjectMember { UserId = userId });

        if (project.Members.Count == 0)
            return BadRequest(new { message = "Нужен хотя бы один участник проекта" });

        _context.Projects.Add(project);
        await _context.SaveChangesAsync();

        var created = await ProjectsQuery().FirstAsync(p => p.Id == project.Id);
        return CreatedAtAction(nameof(GetProject), new { id = project.Id }, created);
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<Project>> UpdateProject(int id, [FromBody] CreateProjectDto dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!project.Members.Any(m => m.UserId == uid))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Вы не участник этого проекта" });

        if (string.IsNullOrWhiteSpace(dto.Name))
            return BadRequest(new { message = "Название проекта обязательно" });

        project.Name = dto.Name.Trim();
        project.Description = (dto.Description ?? "").Trim();
        project.Repo = (dto.Repo ?? "").Trim();
        project.Link = (dto.Link ?? "").Trim();

        if (dto.MemberIds is not null)
        {
            var memberIds = dto.MemberIds.Distinct().ToList();
            if (!memberIds.Contains(uid.Value))
                memberIds.Add(uid.Value);

            var validIds = await _context.Users
                .Where(u => memberIds.Contains(u.Id))
                .Select(u => u.Id)
                .ToListAsync();

            var toRemove = project.Members.Where(m => !validIds.Contains(m.UserId)).ToList();
            foreach (var m in toRemove)
                _context.ProjectMembers.Remove(m);

            var existing = project.Members.Select(m => m.UserId).ToHashSet();
            foreach (var userId in validIds.Where(id => !existing.Contains(id)))
                project.Members.Add(new ProjectMember { ProjectId = project.Id, UserId = userId });
        }

        await _context.SaveChangesAsync();
        var updated = await ProjectsQuery().FirstAsync(p => p.Id == project.Id);
        return Ok(updated);
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPut("{id:int}/archive")]
    public async Task<IActionResult> ArchiveProject(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!project.Members.Any(m => m.UserId == uid))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Вы не участник этого проекта" });

        project.IsArchived = !project.IsArchived;
        await _context.SaveChangesAsync();
        return Ok(project);
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPost("{id:int}/members/{userId:int}")]
    public async Task<IActionResult> AddMember(int id, int userId)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!project.Members.Any(m => m.UserId == uid))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Вы не участник этого проекта" });

        var user = await _context.Users.FindAsync(userId);
        if (user is null) return NotFound(new { message = "Пользователь не найден" });

        if (project.Members.Any(m => m.UserId == userId))
            return Conflict(new { message = "Пользователь уже участник проекта" });

        _context.ProjectMembers.Add(new ProjectMember { ProjectId = id, UserId = userId });
        await _context.SaveChangesAsync();
        return Ok(new { projectId = id, userId });
    }

    [Authorize(Roles = "Менеджер")]
    [HttpDelete("{id:int}/members/{userId:int}")]
    public async Task<IActionResult> RemoveMember(int id, int userId)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var project = await ProjectsQuery().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null) return NotFound(new { message = "Проект не найден" });
        if (!project.Members.Any(m => m.UserId == uid))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Вы не участник этого проекта" });

        if (userId == uid)
            return BadRequest(new { message = "Нельзя удалить себя из проекта" });

        var member = await _context.ProjectMembers.FindAsync(id, userId);
        if (member is null) return NotFound(new { message = "Участник не найден" });

        _context.ProjectMembers.Remove(member);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}
