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

    public static bool TryToMask(IEnumerable<string>? apiRoles, out string mask)
    {
        var roles = ProjectRole.None;

        if (apiRoles is not null)
        {
            foreach (var apiRole in apiRoles)
            {
                if (string.IsNullOrWhiteSpace(apiRole))
                {
                    mask = "000";
                    return false;
                }

                switch (apiRole.Trim().ToLowerInvariant())
                {
                    case "lead":
                        roles |= ProjectRole.Lead;
                        break;
                    case "tester":
                        roles |= ProjectRole.Tester;
                        break;
                    case "developer":
                        roles |= ProjectRole.Developer;
                        break;
                    default:
                        mask = "000";
                        return false;
                }
            }
        }

        mask = ToMask(roles);
        return true;
    }

    private static string ToMask(ProjectRole roles) =>
        $"{(roles.HasFlag(ProjectRole.Lead) ? '1' : '0')}{(roles.HasFlag(ProjectRole.Tester) ? '1' : '0')}{(roles.HasFlag(ProjectRole.Developer) ? '1' : '0')}";
}
