using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using BugTracker.Data;
using BugTracker.Models;
using BugTracker.DTOs;
using BugTracker.Services;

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

    private readonly AppDbContext _context;
    private readonly IProjectAccessService _projectAccess;
    private readonly IAttachmentStorage _attachmentStorage;

    public TicketsController(
        AppDbContext context,
        IProjectAccessService projectAccess,
        IAttachmentStorage attachmentStorage)
    {
        _context = context;
        _projectAccess = projectAccess;
        _attachmentStorage = attachmentStorage;
    }

    private int? CurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }

    private Task<bool> IsProjectMemberAsync(int projectId, int userId) =>
        _context.ProjectMembers.AnyAsync(m => m.ProjectId == projectId && m.UserId == userId);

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
            .Include(t => t.Files)
            .Include(t => t.AuditLogs).ThenInclude(a => a.Actor)
            .Include(t => t.AuditLogs).ThenInclude(a => a.Attachments);

    private Task<Ticket> LoadTicketDetailsAsync(int id) =>
        TicketDetailQuery().AsSplitQuery().FirstAsync(t => t.Id == id);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TicketDto>>> GetTickets([FromQuery] string? status)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var query = TicketListQuery()
            .Where(t => _context.ProjectMembers.Any(m => m.ProjectId == t.ProjectId && m.UserId == uid));

        if (!string.IsNullOrWhiteSpace(status))
        {
            var statuses = status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            query = query.Where(t => statuses.Contains(t.Status));
        }

        var tickets = await query
            .AsSplitQuery()
            .OrderByDescending(t => t.Id)
            .ToListAsync();

        return Ok(tickets.Select(t => t.ToDto(false)).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<TicketDto>> GetTicket(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await TicketDetailQuery()
            .AsSplitQuery()
            .FirstOrDefaultAsync(t => t.Id == id);
        if (ticket == null)
            return NotFound("Тикет не найден.");

        if (!await IsProjectMemberAsync(ticket.ProjectId, uid.Value))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Нет доступа к тикету этого проекта" });

        return Ok(ticket.ToDto(true));
    }

    [HttpPost]
    [RequestSizeLimit(25_000_000)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<TicketDto>> CreateTicket([FromForm] CreateTicketDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Description))
            return BadRequest(new { message = "Описание обязательно." });
        if (!string.IsNullOrWhiteSpace(dto.Title) && dto.Title.Trim().Length > 80)
            return BadRequest(new { message = "Название должно быть не длиннее 80 символов." });
        if (dto.ProjectId <= 0)
            return BadRequest(new { message = "Выберите проект." });

        var project = await _context.Projects.FirstOrDefaultAsync(p => p.Id == dto.ProjectId);
        if (project is null)
            return BadRequest(new { message = "Проект с таким ID не найден." });
        if (project.IsArchived)
            return BadRequest(new { message = "Нельзя создать тикет в архивном проекте." });

        var authorId = CurrentUserId() ?? 0;
        if (authorId == 0)
            return Unauthorized(new { message = "Не удалось определить пользователя." });
        if (!await _projectAccess.HasRoleAsync(dto.ProjectId, authorId, ProjectRole.Tester))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль тестировщика в этом проекте." });

        var files = dto.Files.ToList();
        if (dto.Photo is not null)
            files.Add(dto.Photo);
        var validationError = AttachmentFilePolicy.Validate(files);
        if (validationError is not null)
            return BadRequest(new { message = validationError });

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
            Status = "Created",
            AuthorId = authorId
        };

        if (!string.IsNullOrWhiteSpace(dto.Priority) && Priorities.Contains(dto.Priority))
            ticket.Priority = NormalizePriority(dto.Priority);

        var savedFiles = new List<TicketAttachment>();
        try
        {
            await _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                await using var transaction = await _context.Database.BeginTransactionAsync();

                _context.Tickets.Add(ticket);
                var audit = new TicketAuditLog
                {
                    Ticket = ticket,
                    ActorId = authorId,
                    Action = "Created",
                    Details = files.Count == 0 ? "Тикет создан" : $"Тикет создан (файлов: {files.Count})",
                    CreatedAt = DateTime.UtcNow
                };
                _context.TicketAuditLogs.Add(audit);
                await _context.SaveChangesAsync();

                await SaveAttachmentsAsync(files, ticket.Id, audit.Id, authorId, savedFiles);
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            });
        }
        catch
        {
            await DeleteSavedFilesAsync(savedFiles);
            throw;
        }

        var created = await LoadTicketDetailsAsync(ticket.Id);
        return Ok(created.ToDto(true));
    }

    [HttpPut("{id}/plan")]
    public async Task<ActionResult<TicketDto>> PlanTicket(int id, [FromBody] PlanTicketDto dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");

        if (!await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Lead))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида в этом проекте." });

        if (dto.Deadline < DateTime.UtcNow)
            return BadRequest("Дедлайн не может быть раньше текущей даты.");

        if (string.IsNullOrWhiteSpace(dto.PriorityReason))
            return BadRequest("Основание приоритета обязательно для заполнения.");

        if (!Priorities.Contains(dto.Priority))
            return BadRequest("Приоритет: Low, Normal, High или Urgent.");

        var assignee = await _context.Users.FirstOrDefaultAsync(u => u.Id == dto.AssigneeId);
        if (assignee is null)
            return BadRequest("Ответственный должен быть участником проекта.");
        if (!await _projectAccess.HasRoleAsync(ticket.ProjectId, dto.AssigneeId, ProjectRole.Developer))
            return BadRequest("Исполнитель должен быть участником проекта с ролью Разработчик.");

        ticket.Priority = NormalizePriority(dto.Priority);
        ticket.PriorityReason = dto.PriorityReason;
        ticket.Deadline = dto.Deadline;
        ticket.AssigneeId = dto.AssigneeId;
        ticket.AssignerId = uid;
        ticket.Status = "Assigned";

        AddAudit(ticket.Id, "Assigned",
            $"Назначен исполнитель «{assignee.Name}», приоритет {ticket.Priority}");
        await _context.SaveChangesAsync();

        var updated = await LoadTicketDetailsAsync(ticket.Id);
        return Ok(updated.ToDto(true));
    }

    [HttpPost("{id}/start")]
    public async Task<ActionResult<TicketDto>> StartTicket(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");
        if (!await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Developer))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль разработчика в этом проекте." });
        if (ticket.AssigneeId != uid.Value)
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Действие доступно только назначенному исполнителю." });

        if (ticket.Status != "Assigned")
            return BadRequest("В работу можно взять только тикет в статусе Assigned.");

        ticket.Status = "InProgress";
        AddAudit(ticket.Id, "Started", "Взят в работу");
        await _context.SaveChangesAsync();

        var updated = await LoadTicketDetailsAsync(ticket.Id);
        return Ok(updated.ToDto(true));
    }

    [HttpPost("{id}/solution")]
    public async Task<ActionResult<SolutionDto>> AddSolution(int id, [FromBody] CreateSolutionDto dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");
        if (!await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Developer))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль разработчика в этом проекте." });
        if (ticket.AssigneeId != uid.Value)
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Действие доступно только назначенному исполнителю." });

        if (ticket.Status is not ("Assigned" or "InProgress" or "Rework"))
            return BadRequest("Решение можно добавить только для тикета в статусе Assigned, InProgress или Rework.");

        if (string.IsNullOrWhiteSpace(dto.Description))
            return BadRequest("Описание решения обязательно.");

        var solution = new Solution
        {
            Description = dto.Description.Trim(),
            CommitLink = (dto.CommitLink ?? "").Trim(),
            Release = (dto.Release ?? "").Trim(),
            TicketId = id,
            AuthorId = uid
        };

        _context.Solutions.Add(solution);
        ticket.Status = "OnReview";
        AddAudit(ticket.Id, "SolutionSubmitted", "Решение отправлено на проверку");
        await _context.SaveChangesAsync();

        var created = await _context.Solutions
            .Include(s => s.Author)
            .FirstAsync(s => s.Id == solution.Id);
        return Ok(created.ToDto());
    }

    [HttpPost("{id}/review")]
    [RequestSizeLimit(25_000_000)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<TicketDto>> ReviewTicket(int id, [FromForm] ReviewTicketDto dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");
        if (!await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Tester))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль тестировщика в этом проекте." });

        if (ticket.Status != "OnReview")
            return BadRequest("Проверка возможна только для тикета в статусе OnReview.");
        if (!dto.IsAccepted && string.IsNullOrWhiteSpace(dto.Comment))
            return BadRequest("При возврате на доработку необходимо указать причину.");

        var validationError = AttachmentFilePolicy.Validate(dto.Files);
        if (validationError is not null)
            return BadRequest(new { message = validationError });

        var action = dto.IsAccepted ? "Closed" : "Reworked";
        var details = dto.IsAccepted
            ? string.IsNullOrWhiteSpace(dto.Comment) ? "Тикет закрыт" : $"Тикет закрыт: {dto.Comment}"
            : $"Возврат на доработку: {dto.Comment}";
        var savedFiles = new List<TicketAttachment>();

        try
        {
            await _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                await using var transaction = await _context.Database.BeginTransactionAsync();

                ticket.Status = dto.IsAccepted ? "Closed" : "Rework";
                var audit = new TicketAuditLog
                {
                    TicketId = ticket.Id,
                    ActorId = uid,
                    Action = action,
                    Details = details,
                    CreatedAt = DateTime.UtcNow
                };
                _context.TicketAuditLogs.Add(audit);
                await _context.SaveChangesAsync();

                await SaveAttachmentsAsync(dto.Files, ticket.Id, audit.Id, uid.Value, savedFiles);
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            });
        }
        catch
        {
            await DeleteSavedFilesAsync(savedFiles);
            throw;
        }

        var updated = await LoadTicketDetailsAsync(ticket.Id);
        return Ok(updated.ToDto(true));
    }

    [HttpPost("{id}/close")]
    public async Task<ActionResult<TicketDto>> CloseTicket(int id)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");
        if (ticket.Status == "Closed")
            return BadRequest("Тикет уже закрыт.");
        if (!await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Lead))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида в этом проекте." });

        ticket.Status = "Closed";
        AddAudit(ticket.Id, "Closed", "Тикет закрыт менеджером");
        await _context.SaveChangesAsync();

        var updated = await LoadTicketDetailsAsync(ticket.Id);
        return Ok(updated.ToDto(true));
    }

    [HttpPost("{id}/reopen")]
    public async Task<ActionResult<TicketDto>> ReopenTicket(int id, [FromBody] ReviewTicketDto? dto)
    {
        var uid = CurrentUserId();
        if (uid is null) return Unauthorized();

        var ticket = await _context.Tickets.FindAsync(id);
        if (ticket == null) return NotFound("Тикет не найден.");
        if (ticket.Status != "Closed")
            return BadRequest("Повторно открыть можно только закрытый тикет.");

        var isTester = await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Tester);
        var isLead = await _projectAccess.HasRoleAsync(ticket.ProjectId, uid.Value, ProjectRole.Lead);
        if (!isTester && !isLead)
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Требуется роль лида или тестировщика в этом проекте." });

        var reason = (dto?.Comment ?? "").Trim();
        if (string.IsNullOrWhiteSpace(reason))
            return BadRequest("Укажите причину повторного открытия.");

        ticket.Status = "InProgress";
        AddAudit(ticket.Id, "Reopened", reason);
        await _context.SaveChangesAsync();

        var updated = await LoadTicketDetailsAsync(ticket.Id);
        return Ok(updated.ToDto(true));
    }

    private async Task SaveAttachmentsAsync(
        IEnumerable<IFormFile> files,
        int ticketId,
        int auditLogId,
        int authorId,
        List<TicketAttachment> savedFiles)
    {
        foreach (var file in files)
        {
            var attachment = await _attachmentStorage.SaveAsync(file);
            attachment.TicketId = ticketId;
            attachment.TicketAuditLogId = auditLogId;
            attachment.UploadedById = authorId;
            _context.TicketAttachments.Add(attachment);
            savedFiles.Add(attachment);
        }
    }

    private async Task DeleteSavedFilesAsync(IEnumerable<TicketAttachment> files)
    {
        foreach (var file in files)
        {
            try
            {
                await _attachmentStorage.DeleteAsync(file.StoredFileName);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }

    private static string NormalizePriority(string priority) =>
        priority.Equals("Medium", StringComparison.OrdinalIgnoreCase) ? "Normal" : priority;
}
