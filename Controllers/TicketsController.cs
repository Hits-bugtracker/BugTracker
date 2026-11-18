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
}