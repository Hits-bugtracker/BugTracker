using BugTracker.Models;
using BugTracker.Services;

namespace BugTracker.DTOs;

public static class DtoMapping
{
    public static UserDto ToDto(this User user) => new()
    {
        Id = user.Id,
        Name = user.Name,
        Email = user.Email
    };

    public static ProjectMemberDto ToDto(this ProjectMember member) => new()
    {
        ProjectId = member.ProjectId,
        UserId = member.UserId,
        Name = member.User?.Name ?? string.Empty,
        Email = member.User?.Email ?? string.Empty,
        Roles = ProjectRoleMask.ToApiRoles(member.Roles)
    };

    public static ProjectDto ToDto(this Project project, int currentUserId)
    {
        var myMask = project.Members
            .Where(m => m.UserId == currentUserId)
            .Select(m => m.Roles)
            .SingleOrDefault();

        return new ProjectDto
        {
            Id = project.Id,
            Name = project.Name,
            Description = project.Description,
            Repo = project.Repo,
            Link = project.Link,
            IsArchived = project.IsArchived,
            CreatedAt = project.CreatedAt,
            MyRoles = myMask is null ? Array.Empty<string>() : ProjectRoleMask.ToApiRoles(myMask),
            Members = project.Members
                .OrderBy(m => m.User?.Name)
                .Select(m => m.ToDto())
                .ToList()
        };
    }

    public static ProjectSummaryDto ToSummaryDto(this Project project) => new()
    {
        Id = project.Id,
        Name = project.Name,
        Description = project.Description,
        Repo = project.Repo,
        Link = project.Link,
        IsArchived = project.IsArchived,
        CreatedAt = project.CreatedAt
    };

    public static SolutionDto ToDto(this Solution solution) => new()
    {
        Id = solution.Id,
        Description = solution.Description,
        CommitLink = solution.CommitLink,
        Release = solution.Release,
        CreatedAt = solution.CreatedAt,
        TicketId = solution.TicketId,
        AuthorId = solution.AuthorId,
        Author = solution.Author?.ToDto()
    };

    public static TicketAttachmentDto ToDto(this TicketAttachment attachment) => new()
    {
        Id = attachment.Id,
        FileName = attachment.OriginalFileName,
        ContentType = attachment.ContentType,
        Size = attachment.Size,
        CreatedAt = attachment.CreatedAt,
        DownloadUrl = $"/api/Attachments/{attachment.Id}"
    };

    public static TicketAuditLogDto ToDto(this TicketAuditLog log) => new()
    {
        Id = log.Id,
        TicketId = log.TicketId,
        ActorId = log.ActorId,
        Actor = log.Actor?.ToDto(),
        Action = log.Action,
        Details = log.Details,
        CreatedAt = log.CreatedAt,
        Attachments = log.Attachments.Select(a => a.ToDto()).ToList()
    };

    public static TicketDto ToDto(this Ticket ticket, bool includeDetails)
    {
        var attachments = !includeDetails
                          && ticket.Attachments.StartsWith("data:", StringComparison.Ordinal)
            ? "embedded"
            : ticket.Attachments;

        return new TicketDto
        {
            Id = ticket.Id,
            Title = ticket.Title,
            Description = ticket.Description,
            StepsToReproduce = ticket.StepsToReproduce,
            ExpectedResult = ticket.ExpectedResult,
            ActualResult = ticket.ActualResult,
            Environment = ticket.Environment,
            Attachments = attachments,
            Severity = ticket.Severity,
            Priority = ticket.Priority,
            PriorityReason = ticket.PriorityReason,
            Deadline = ticket.Deadline,
            Status = ticket.Status,
            CreatedAt = ticket.CreatedAt,
            ProjectId = ticket.ProjectId,
            Project = ticket.Project?.ToSummaryDto(),
            AuthorId = ticket.AuthorId,
            Author = ticket.Author?.ToDto(),
            AssignerId = ticket.AssignerId,
            Assigner = ticket.Assigner?.ToDto(),
            AssigneeId = ticket.AssigneeId,
            Assignee = ticket.Assignee?.ToDto(),
            Solutions = ticket.Solutions.Select(s => s.ToDto()).ToList(),
            AuditLogs = includeDetails
                ? ticket.AuditLogs.OrderByDescending(a => a.CreatedAt).Select(a => a.ToDto()).ToList()
                : new List<TicketAuditLogDto>(),
            Files = includeDetails
                ? ticket.Files.Select(f => f.ToDto()).ToList()
                : new List<TicketAttachmentDto>()
        };
    }
}
