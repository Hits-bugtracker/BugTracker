using System.Security.Claims;
using BugTracker.Data;
using BugTracker.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Controllers;

[Authorize]
[Route("api/[controller]")]
[ApiController]
public class AttachmentsController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IAttachmentStorage _attachmentStorage;

    public AttachmentsController(AppDbContext context, IAttachmentStorage attachmentStorage)
    {
        _context = context;
        _attachmentStorage = attachmentStorage;
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Download(int id)
    {
        var rawUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(rawUserId, out var userId))
            return Unauthorized();

        var attachment = await _context.TicketAttachments
            .Include(a => a.Ticket)
            .FirstOrDefaultAsync(a => a.Id == id);
        if (attachment?.Ticket is null)
            return NotFound("Вложение не найдено.");

        var isMember = await _context.ProjectMembers.AnyAsync(m =>
            m.ProjectId == attachment.Ticket.ProjectId && m.UserId == userId);
        if (!isMember)
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Нет доступа к вложению этого проекта." });

        try
        {
            var stream = await _attachmentStorage.OpenReadAsync(attachment.StoredFileName);
            return File(stream, attachment.ContentType, attachment.OriginalFileName);
        }
        catch (FileNotFoundException)
        {
            return NotFound("Файл вложения не найден.");
        }
    }
}
