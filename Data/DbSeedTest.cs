using BugTracker.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Data;

public static class DbSeeder
{
	public static void Seed(AppDbContext db)
	{
		EnsureProjectMembers(db);

		if (db.Users.Any())
			return;

		var hasher = new PasswordHasher<User>();

		var tester = new User
		{
			Name = "Анна Тестировщик",
			Email = "tester@demo.local",
			Role = "Тестировщик"
		};
		tester.PasswordHash = hasher.HashPassword(tester, "1234");

		var dev = new User
		{
			Name = "Игорь Разработчик",
			Email = "dev@demo.local",
			Role = "Разработчик"
		};
		dev.PasswordHash = hasher.HashPassword(dev, "1234");

		var manager = new User
		{
			Name = "Мария Менеджер",
			Email = "manager@demo.local",
			Role = "Менеджер"
		};
		manager.PasswordHash = hasher.HashPassword(manager, "1234");

		db.Users.AddRange(tester, dev, manager);

		var project = new Project
		{
			Name = "Учебный проект",
			Description = "Демо-проект для модуля 3",
			IsArchived = false
		};
		db.Projects.Add(project);
		db.SaveChanges();

		db.ProjectMembers.AddRange(
			new ProjectMember { ProjectId = project.Id, UserId = tester.Id },
			new ProjectMember { ProjectId = project.Id, UserId = dev.Id },
			new ProjectMember { ProjectId = project.Id, UserId = manager.Id }
		);
		db.SaveChanges();
	}

	/// <summary>Если проекты уже есть, а участников нет — связать всех пользователей со всеми проектами (Cacoo M2M).</summary>
	private static void EnsureProjectMembers(AppDbContext db)
	{
		if (!db.Projects.Any() || !db.Users.Any()) return;
		if (db.ProjectMembers.Any()) return;

		var projectIds = db.Projects.Select(p => p.Id).ToList();
		var userIds = db.Users.Select(u => u.Id).ToList();
		foreach (var pid in projectIds)
		foreach (var uid in userIds)
			db.ProjectMembers.Add(new ProjectMember { ProjectId = pid, UserId = uid });

		db.SaveChanges();
	}
}