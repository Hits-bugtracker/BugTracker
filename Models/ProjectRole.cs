namespace BugTracker.Models;

[Flags]
public enum ProjectRole
{
    None = 0,
    Lead = 4,
    Tester = 2,
    Developer = 1
}
