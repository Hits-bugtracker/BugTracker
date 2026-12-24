namespace BugTracker.Services;

public static class AttachmentFilePolicy
{
    public const int MaxFiles = 10;
    public const long MaxFileSize = 4_000_000;
    public const long MaxTotalSize = 20_000_000;

    private static readonly Dictionary<string, string[]> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = new[] { "image/jpeg", "image/jpg" },
        [".jpeg"] = new[] { "image/jpeg", "image/jpg" },
        [".png"] = new[] { "image/png" },
        [".gif"] = new[] { "image/gif" },
        [".webp"] = new[] { "image/webp" },
        [".txt"] = new[] { "text/plain", "application/octet-stream" },
        [".log"] = new[] { "text/plain", "application/octet-stream" }
    };

    public static string? Validate(IReadOnlyCollection<IFormFile> files)
    {
        if (files.Count > MaxFiles)
            return $"Можно прикрепить не больше {MaxFiles} файлов.";
        if (files.Sum(f => f.Length) > MaxTotalSize)
            return "Общий размер вложений не должен превышать 20 МБ.";

        foreach (var file in files)
        {
            if (file.Length == 0)
                return $"Файл «{Path.GetFileName(file.FileName)}» пуст.";
            if (file.Length > MaxFileSize)
                return $"Файл «{Path.GetFileName(file.FileName)}» больше 4 МБ.";

            var fileName = Path.GetFileName(file.FileName);
            if (string.IsNullOrWhiteSpace(fileName) || fileName.Length > 255)
                return "Некорректное имя файла.";

            var extension = Path.GetExtension(fileName);
            if (!AllowedTypes.TryGetValue(extension, out var contentTypes))
                return $"Файл «{fileName}» имеет неподдерживаемый формат.";
            var isTextFile = extension.Equals(".txt", StringComparison.OrdinalIgnoreCase)
                || extension.Equals(".log", StringComparison.OrdinalIgnoreCase);
            if (!isTextFile
                && !string.IsNullOrWhiteSpace(file.ContentType)
                && !contentTypes.Contains(file.ContentType, StringComparer.OrdinalIgnoreCase))
            {
                return $"Файл «{fileName}» имеет неподдерживаемый MIME-тип.";
            }
        }

        return null;
    }

    public static string GetContentType(IFormFile file)
    {
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (extension is ".txt" or ".log")
            return "text/plain";
        if (!string.IsNullOrWhiteSpace(file.ContentType))
            return file.ContentType;

        return extension switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".gif" => "image/gif",
            ".webp" => "image/webp",
            _ => "application/octet-stream"
        };
    }
}
