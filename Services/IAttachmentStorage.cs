using BugTracker.Models;

namespace BugTracker.Services;

public interface IAttachmentStorage
{
    Task<TicketAttachment> SaveAsync(IFormFile file, CancellationToken cancellationToken = default);
    Task<Stream> OpenReadAsync(string storedFileName, CancellationToken cancellationToken = default);
    Task DeleteAsync(string storedFileName, CancellationToken cancellationToken = default);
}
