using BugTracker.Models;

namespace BugTracker.Services;

public static class ProjectRoleMask
{
    public static ProjectRole Parse(string? mask)
    {
        if (mask is null || mask.Length != 3 || mask.Any(c => c is not ('0' or '1')))
            throw new ArgumentException("Маска ролей должна состоять из трёх символов: 0 или 1.", nameof(mask));

        var roles = ProjectRole.None;
        if (mask[0] == '1') roles |= ProjectRole.Lead;
        if (mask[1] == '1') roles |= ProjectRole.Tester;
        if (mask[2] == '1') roles |= ProjectRole.Developer;
        return roles;
    }

    public static bool HasRole(string? mask, ProjectRole role) =>
        role != ProjectRole.None && Parse(mask).HasFlag(role);

    public static string[] ToApiRoles(string? mask)
    {
        var roles = Parse(mask);
        var result = new List<string>(3);

        if (roles.HasFlag(ProjectRole.Lead)) result.Add("lead");
        if (roles.HasFlag(ProjectRole.Tester)) result.Add("tester");
        if (roles.HasFlag(ProjectRole.Developer)) result.Add("developer");

        return result.ToArray();
    }
}
