using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace BugTracker.DTOs;

public class CreateTicketDto
{
    // string? — иначе при [ApiController] + NRT пустые form-поля дают
    // «One or more validation errors occurred»
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string? StepsToReproduce { get; set; }
    public string? ExpectedResult { get; set; }
    public string? ActualResult { get; set; }
    public string? Environment { get; set; }
    public string? Severity { get; set; }
    public string? Priority { get; set; }

    [BindingBehavior(BindingBehavior.Optional)]
    public int ProjectId { get; set; }

    /// <summary>Старое поле для совместимости с предыдущей версией frontend.</summary>
    public IFormFile? Photo { get; set; }

    public List<IFormFile> Files { get; set; } = new();
}
