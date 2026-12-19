using BugTracker.Data;
using BugTracker.Models;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Services;

public class ProjectAccessService : IProjectAccessService
{
    private readonly AppDbContext _context;

    public ProjectAccessService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ProjectRole> GetRolesAsync(int projectId, int userId)
    {
        var mask = await _context.ProjectMembers
            .Where(m => m.ProjectId == projectId && m.UserId == userId)
            .Select(m => m.Roles)
            .SingleOrDefaultAsync();

        return mask is null ? ProjectRole.None : ProjectRoleMask.Parse(mask);
    }

    public async Task<bool> HasRoleAsync(int projectId, int userId, ProjectRole role)
    {
        var roles = await GetRolesAsync(projectId, userId);
        return role != ProjectRole.None && roles.HasFlag(role);
    }
}
