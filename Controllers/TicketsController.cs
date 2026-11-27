using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using BugTracker.Data;
using BugTracker.Models;
using BugTracker.DTOs;

namespace BugTracker.Controllers;

[Route("api/[controller]")]
[ApiController]
public class TicketsController : ControllerBase
{
    private readonly AppDbContext _context;

    public TicketsController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetTickets([FromQuery] string? status)
    {
        var query = _context.Tickets
            .Include(t => t.Project)
            .Include(t => t.Assignee)
            .Include(t => t.Solutions)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(t => t.Status == status);

        var tickets = await query
            .OrderByDescending(t => t.Id)
            .ToListAsync();

        return Ok(tickets);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetTicket(int id)
    {
        var ticket = await _context.Tickets
            .Include(t => t.Project)
            .Include(t => t.Assignee)
            .Include(t => t.Solutions)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (ticket == null)
            return NotFound("Тикет не найден.");

        return Ok(ticket);
    }

    [HttpPost]
    public async Task<IActionResult> CreateTicket([FromBody] CreateTicketDto dto)
    {
        var projectExists = await _context.Projects.AnyAsync(p => p.Id == dto.ProjectId);
        if (!projectExists)
            return BadRequest("Проект с таким ID не найден.");

        var ticket = new Ticket
        {
            Title = dto.Title,
            Description = dto.Description,
            StepsToReproduce = dto.StepsToReproduce,
            ExpectedResult = dto.ExpectedResult,
            ActualResult = dto.ActualResult,
            Environment = dto.Environment,
            Severity = dto.Severity,
            ProjectId = dto.ProjectId,
            Status = "Created" 
        };

        _context.Tickets.Add(ticket);
        await _context.SaveChangesAsync();

        return Ok(ticket);
    }

    [HttpPut("{id}/plan")]
    public async Task<IActionResult> PlanTicket(int id, [FromBody] PlanTicketDto dto)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (dto.Deadline < DateTime.UtcNow)
            return BadRequest("Дедлайн не может быть раньше текущей даты.");

        if (string.IsNullOrWhiteSpace(dto.PriorityReason))
            return BadRequest("Основание приоритета обязательно для заполнения.");

        ticket.Priority = dto.Priority;
        ticket.PriorityReason = dto.PriorityReason;
        ticket.Deadline = dto.Deadline;
        ticket.AssigneeId = dto.AssigneeId;
        ticket.Status = "Assigned";

        await _context.SaveChangesAsync();
        return Ok(ticket);
    }

    [HttpPost("{id}/solution")]
    public async Task<IActionResult> AddSolution(int id, [FromBody] CreateSolutionDto dto)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (ticket.Status != "Assigned" && ticket.Status != "Rework")
            return BadRequest("Решение можно добавить только для тикета в статусе 'Assigned' или 'Rework'.");

        if (string.IsNullOrWhiteSpace(dto.CommitLink) || string.IsNullOrWhiteSpace(dto.Release))
            return BadRequest("Ссылка на коммит и релиз обязательны.");

        var solution = new Solution
        {
            Description = dto.Description,
            CommitLink = dto.CommitLink,
            Release = dto.Release,
            TicketId = id
        };

        _context.Solutions.Add(solution);
        ticket.Status = "OnReview"; 
        await _context.SaveChangesAsync();
        return Ok(solution);
    }

    [HttpPost("{id}/review")]
    public async Task<IActionResult> ReviewTicket(int id, [FromBody] ReviewTicketDto dto)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (ticket.Status != "OnReview")
            return BadRequest("Проверка возможна только для тикета в статусе 'OnReview'.");

        if (dto.IsAccepted)
        {
            ticket.Status = "Closed";
        }
        else
        {
            if (string.IsNullOrWhiteSpace(dto.Comment))
                return BadRequest("При возврате на доработку необходимо указать причину.");

            ticket.Status = "Rework";
        }

        await _context.SaveChangesAsync();
        return Ok(ticket);
    }
}