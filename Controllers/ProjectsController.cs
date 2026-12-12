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

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Project>>> GetProjects()
    {
        return await _context.Projects
            .Include(p => p.Members).ThenInclude(m => m.User)
            .OrderBy(p => p.Name)
            .ToListAsync();
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPost]
    public async Task<ActionResult<Project>> CreateProject([FromBody] CreateProjectDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return BadRequest(new { message = "Название проекта обязательно" });

        var project = new Project
        {
            Name = dto.Name.Trim(),
            Description = (dto.Description ?? "").Trim(),
            Repo = (dto.Repo ?? "").Trim(),
            Link = (dto.Link ?? "").Trim(),
        };

        var memberIds = (dto.MemberIds ?? Array.Empty<int>()).Distinct().ToList();
        if (memberIds.Count > 0)
        {
            var validIds = await _context.Users
                .Where(u => memberIds.Contains(u.Id))
                .Select(u => u.Id)
                .ToListAsync();

            foreach (var userId in validIds)
                project.Members.Add(new ProjectMember { UserId = userId });
        }

        _context.Projects.Add(project);
        await _context.SaveChangesAsync();

        var created = await _context.Projects
            .Include(p => p.Members).ThenInclude(m => m.User)
            .FirstAsync(p => p.Id == project.Id);

        return CreatedAtAction(nameof(GetProjects), new { id = project.Id }, created);
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPost("{id:int}/members/{userId:int}")]
    public async Task<IActionResult> AddMember(int id, int userId)
    {
        var project = await _context.Projects.FindAsync(id);
        if (project == null) return NotFound("Проект не найден.");

        var user = await _context.Users.FindAsync(userId);
        if (user == null) return NotFound("Пользователь не найден.");

        var exists = await _context.ProjectMembers.AnyAsync(m => m.ProjectId == id && m.UserId == userId);
        if (exists) return Conflict("Пользователь уже участник проекта.");

        _context.ProjectMembers.Add(new ProjectMember { ProjectId = id, UserId = userId });
        await _context.SaveChangesAsync();
        return Ok(new { projectId = id, userId });
    }

    [Authorize(Roles = "Менеджер")]
    [HttpDelete("{id:int}/members/{userId:int}")]
    public async Task<IActionResult> RemoveMember(int id, int userId)
    {
        var member = await _context.ProjectMembers.FindAsync(id, userId);
        if (member == null) return NotFound("Участник не найден.");

        _context.ProjectMembers.Remove(member);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}
