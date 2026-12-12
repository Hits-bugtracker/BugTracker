using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using BugTracker.Data;
using BugTracker.Models;
using BugTracker.DTOs;

namespace BugTracker.Controllers;

[Authorize]
[Route("api/[controller]")]
[ApiController]
public class TicketsController : ControllerBase
{
    private static readonly HashSet<string> Priorities = new(StringComparer.OrdinalIgnoreCase)
    {
        "Low", "Normal", "High", "Urgent", "Medium"
    };

    private static readonly HashSet<string> PhotoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"
    };

    private readonly AppDbContext _context;

    public TicketsController(AppDbContext context)
    {
        _context = context;
    }

    private int? CurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }

    private void AddAudit(int ticketId, string action, string details = "")
    {
        _context.TicketAuditLogs.Add(new TicketAuditLog
        {
            TicketId = ticketId,
            ActorId = CurrentUserId(),
            Action = action,
            Details = details,
            CreatedAt = DateTime.UtcNow
        });
    }

    private IQueryable<Ticket> TicketListQuery() =>
        _context.Tickets
            .Include(t => t.Project)
            .Include(t => t.Author)
            .Include(t => t.Assigner)
            .Include(t => t.Assignee)
            .Include(t => t.Solutions).ThenInclude(s => s.Author);

    private IQueryable<Ticket> TicketDetailQuery() =>
        TicketListQuery()
            .Include(t => t.AuditLogs).ThenInclude(a => a.Actor);

    [HttpGet]
    public async Task<IActionResult> GetTickets([FromQuery] string? status)
    {
        var query = TicketListQuery().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var statuses = status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            query = query.Where(t => statuses.Contains(t.Status));
        }

        var tickets = await query
            .AsSplitQuery()
            .OrderByDescending(t => t.Id)
            .ToListAsync();

        // В списке не тащим огромный base64 — полное фото только на карточке тикета
        foreach (var t in tickets)
        {
            if (!string.IsNullOrEmpty(t.Attachments) && t.Attachments.StartsWith("data:", StringComparison.Ordinal))
                t.Attachments = "embedded";
        }

        return Ok(tickets);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetTicket(int id)
    {
        var ticket = await TicketDetailQuery()
            .AsSplitQuery()
            .FirstOrDefaultAsync(t => t.Id == id);
        if (ticket == null)
            return NotFound("Тикет не найден.");

        ticket.AuditLogs = ticket.AuditLogs.OrderByDescending(a => a.CreatedAt).ToList();
        return Ok(ticket);
    }

    [Authorize(Roles = "Тестировщик,Менеджер")]
    [HttpPost]
    [RequestSizeLimit(5_000_000)]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> CreateTicket([FromForm] CreateTicketDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Description))
            return BadRequest(new { message = "Описание обязательно." });
        if (dto.ProjectId <= 0)
            return BadRequest(new { message = "Выберите проект." });

        var projectExists = await _context.Projects.AnyAsync(p => p.Id == dto.ProjectId);
        if (!projectExists)
            return BadRequest(new { message = "Проект с таким ID не найден." });

        // Фото кладём прямо в Postgres (Attachments как data URL), а не в папку на диске
        string attachments = "";
        if (dto.Photo is { Length: > 0 })
        {
            var contentType = string.IsNullOrWhiteSpace(dto.Photo.ContentType)
                ? "image/png"
                : dto.Photo.ContentType;

            if (!PhotoContentTypes.Contains(contentType))
                return BadRequest(new { message = "Можно прикрепить только изображение (jpg, png, gif, webp)." });

            if (dto.Photo.Length > 4_000_000)
                return BadRequest(new { message = "Размер фото не больше 4 МБ." });

            await using var ms = new MemoryStream();
            await dto.Photo.CopyToAsync(ms);
            var base64 = Convert.ToBase64String(ms.ToArray());
            attachments = $"data:{contentType};base64,{base64}";
        }

        var description = dto.Description.Trim();
        var title = string.IsNullOrWhiteSpace(dto.Title)
            ? description.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).FirstOrDefault() ?? "Без заголовка"
            : dto.Title.Trim();
        if (title.Length > 80) title = title[..80];

        var ticket = new Ticket
        {
            Title = title,
            Description = description,
            StepsToReproduce = dto.StepsToReproduce?.Trim() ?? "",
            ExpectedResult = dto.ExpectedResult?.Trim() ?? "",
            ActualResult = dto.ActualResult?.Trim() ?? "",
            Environment = dto.Environment?.Trim() ?? "",
            Severity = string.IsNullOrWhiteSpace(dto.Severity) ? "Low" : dto.Severity.Trim(),
            ProjectId = dto.ProjectId,
            Attachments = attachments,
            Status = "Created",
            AuthorId = CurrentUserId() ?? 0
        };
        if (ticket.AuthorId == 0)
            return Unauthorized(new { message = "Не удалось определить пользователя." });

        if (!string.IsNullOrWhiteSpace(dto.Priority) && Priorities.Contains(dto.Priority))
            ticket.Priority = NormalizePriority(dto.Priority);

        _context.Tickets.Add(ticket);
        await _context.SaveChangesAsync();

        AddAudit(ticket.Id, "Created",
            string.IsNullOrEmpty(attachments) ? "Тикет создан" : "Тикет создан (с фото)");
        await _context.SaveChangesAsync();

        return Ok(ticket);
    }

    [Authorize(Roles = "Менеджер")]
    [HttpPut("{id}/plan")]
    public async Task<IActionResult> PlanTicket(int id, [FromBody] PlanTicketDto dto)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (dto.Deadline < DateTime.UtcNow)
            return BadRequest("Дедлайн не может быть раньше текущей даты.");

        if (string.IsNullOrWhiteSpace(dto.PriorityReason))
            return BadRequest("Основание приоритета обязательно для заполнения.");

        if (!Priorities.Contains(dto.Priority))
            return BadRequest("Приоритет: Low, Normal, High или Urgent.");

        var assignee = await _context.Users.FirstOrDefaultAsync(u => u.Id == dto.AssigneeId && u.Role == "Разработчик");
        if (assignee == null)
            return BadRequest("Исполнитель должен быть пользователем с ролью Разработчик.");

        ticket.Priority = NormalizePriority(dto.Priority);
        ticket.PriorityReason = dto.PriorityReason;
        ticket.Deadline = dto.Deadline;
        ticket.AssigneeId = dto.AssigneeId;
        ticket.AssignerId = CurrentUserId();
        ticket.Status = "Assigned";

        AddAudit(ticket.Id, "Assigned",
            $"Назначен исполнитель «{assignee.Name}», приоритет {ticket.Priority}");
        await _context.SaveChangesAsync();
        return Ok(ticket);
    }

    [Authorize(Roles = "Разработчик")]
    [HttpPost("{id}/start")]
    public async Task<IActionResult> StartTicket(int id)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (ticket.Status != "Assigned")
            return BadRequest("В работу можно взять только тикет в статусе Assigned.");

        ticket.Status = "InProgress";
        AddAudit(ticket.Id, "Started", "Взят в работу");
        await _context.SaveChangesAsync();
        return Ok(ticket);
    }

    [Authorize(Roles = "Разработчик")]
    [HttpPost("{id}/solution")]
    public async Task<IActionResult> AddSolution(int id, [FromBody] CreateSolutionDto dto)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (ticket.Status is not ("Assigned" or "InProgress" or "Rework"))
            return BadRequest("Решение можно добавить только для тикета в статусе Assigned, InProgress или Rework.");

        if (string.IsNullOrWhiteSpace(dto.CommitLink) || string.IsNullOrWhiteSpace(dto.Release))
            return BadRequest("Ссылка на коммит и релиз обязательны.");

        var solution = new Solution
        {
            Description = dto.Description,
            CommitLink = dto.CommitLink,
            Release = dto.Release,
            TicketId = id,
            AuthorId = CurrentUserId()
        };

        _context.Solutions.Add(solution);
        ticket.Status = "OnReview";
        AddAudit(ticket.Id, "SolutionSubmitted",
            $"Решение отправлено на проверку (коммит {dto.CommitLink}, релиз {dto.Release})");
        await _context.SaveChangesAsync();
        return Ok(solution);
    }

    [Authorize(Roles = "Тестировщик")]
    [HttpPost("{id}/review")]
    public async Task<IActionResult> ReviewTicket(int id, [FromBody] ReviewTicketDto dto)
    {
        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (ticket.Status != "OnReview")
            return BadRequest("Проверка возможна только для тикета в статусе OnReview.");

        if (dto.IsAccepted)
        {
            ticket.Status = "Closed";
            AddAudit(ticket.Id, "Closed",
                string.IsNullOrWhiteSpace(dto.Comment) ? "Тикет закрыт" : $"Тикет закрыт: {dto.Comment}");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(dto.Comment))
                return BadRequest("При возврате на доработку необходимо указать причину.");

            ticket.Status = "Rework";
            AddAudit(ticket.Id, "Reworked", $"Возврат на доработку: {dto.Comment}");
        }

        await _context.SaveChangesAsync();
        return Ok(ticket);
    }

    private static string NormalizePriority(string priority) =>
        priority.Equals("Medium", StringComparison.OrdinalIgnoreCase) ? "Normal" : priority;
}
