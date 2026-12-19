using BugTracker.Models;

namespace BugTracker.Services;

public interface IProjectAccessService
{
    Task<ProjectRole> GetRolesAsync(int projectId, int userId);
    Task<bool> HasRoleAsync(int projectId, int userId, ProjectRole role);
}
