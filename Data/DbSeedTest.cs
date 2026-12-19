using BugTracker.Models;
using Microsoft.AspNetCore.Identity;

namespace BugTracker.Data;

public static class DbSeeder
{
	public static void Seed(AppDbContext db)
	{
		if (db.Users.Any())
			return;

		var hasher = new PasswordHasher<User>();

		var tester = new User
		{
			Name = "Анна Тестировщик",
			Email = "tester@demo.local"
		};
		tester.PasswordHash = hasher.HashPassword(tester, "1234");

		var dev = new User
		{
			Name = "Игорь Разработчик",
			Email = "dev@demo.local"
		};
		dev.PasswordHash = hasher.HashPassword(dev, "1234");

		var manager = new User
		{
			Name = "Мария Менеджер",
			Email = "manager@demo.local"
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
			new ProjectMember { ProjectId = project.Id, UserId = tester.Id, Roles = "010" },
			new ProjectMember { ProjectId = project.Id, UserId = dev.Id, Roles = "001" },
			new ProjectMember { ProjectId = project.Id, UserId = manager.Id, Roles = "100" }
		);
		db.SaveChanges();
	}
}
