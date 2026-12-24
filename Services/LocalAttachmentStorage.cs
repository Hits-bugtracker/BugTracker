using BugTracker.Models;

namespace BugTracker.Services;

public class LocalAttachmentStorage : IAttachmentStorage
{
    private readonly string _storagePath;

    public LocalAttachmentStorage(IConfiguration configuration, IHostEnvironment environment)
    {
        _storagePath = Path.GetFullPath(
            configuration["Attachments:StoragePath"]
            ?? Path.Combine(environment.ContentRootPath, "data", "attachments"));
    }

    public async Task<TicketAttachment> SaveAsync(IFormFile file, CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(_storagePath);

        var originalFileName = Path.GetFileName(file.FileName);
        var storedFileName = $"{Guid.NewGuid():N}{Path.GetExtension(originalFileName).ToLowerInvariant()}";
        var filePath = GetFilePath(storedFileName);

        try
        {
            await using var stream = new FileStream(filePath, FileMode.CreateNew, FileAccess.Write, FileShare.None);
            await file.CopyToAsync(stream, cancellationToken);
        }
        catch
        {
            File.Delete(filePath);
            throw;
        }

        return new TicketAttachment
        {
            OriginalFileName = originalFileName,
            StoredFileName = storedFileName,
            ContentType = AttachmentFilePolicy.GetContentType(file),
            Size = file.Length,
            CreatedAt = DateTime.UtcNow
        };
    }

    public Task<Stream> OpenReadAsync(string storedFileName, CancellationToken cancellationToken = default)
    {
        Stream stream = new FileStream(GetFilePath(storedFileName), FileMode.Open, FileAccess.Read, FileShare.Read);
        return Task.FromResult(stream);
    }

    public Task DeleteAsync(string storedFileName, CancellationToken cancellationToken = default)
    {
        File.Delete(GetFilePath(storedFileName));
        return Task.CompletedTask;
    }

    private string GetFilePath(string storedFileName)
    {
        if (string.IsNullOrWhiteSpace(storedFileName) || Path.GetFileName(storedFileName) != storedFileName)
            throw new ArgumentException("Некорректное имя файла.", nameof(storedFileName));

        return Path.Combine(_storagePath, storedFileName);
    }
}
