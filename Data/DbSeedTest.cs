using BugTracker.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BugTracker.Data;

public static class DbSeeder
{
	public static void Seed(AppDbContext db)
	{
		CleanupMassProjectMembers(db);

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

	/// <summary>
	/// Старый EnsureProjectMembers сажал всех во все проекты.
	/// Новый аккаунт не должен видеть чужие проекты, пока его явно не добавят.
	/// Чистим массовые участности: в «засорённом» проекте оставляем только тех,
	/// кто реально связан с тикетами (автор/исполнитель), плюс одного менеджера-якоря.
	/// </summary>
	private static void CleanupMassProjectMembers(AppDbContext db)
	{
		var userCount = db.Users.Count();
		if (userCount < 2) return;

		var memberThreshold = Math.Max(3, (int)Math.Ceiling(userCount * 0.75));
		var projects = db.Projects.Include(p => p.Members).ToList();
		var polluted = projects.Where(p => p.Members.Count >= memberThreshold).ToList();
		if (polluted.Count == 0) return;

		var managerIds = db.Users
			.Where(u => u.Role == "Менеджер")
			.Select(u => u.Id)
			.ToHashSet();

		var involved = new HashSet<(int ProjectId, int UserId)>();
		foreach (var t in db.Tickets.Select(t => new { t.ProjectId, t.AuthorId, t.AssigneeId }))
		{
			involved.Add((t.ProjectId, t.AuthorId));
			if (t.AssigneeId is int aid && aid > 0)
				involved.Add((t.ProjectId, aid));
		}

		var remove = new List<ProjectMember>();
		foreach (var project in polluted)
		{
			var anchorManagerId = project.Members
				.Where(m => managerIds.Contains(m.UserId))
				.Select(m => m.UserId)
				.OrderBy(id => id)
				.FirstOrDefault();

			foreach (var m in project.Members)
			{
				if (involved.Contains((project.Id, m.UserId))) continue;
				if (anchorManagerId != 0 && m.UserId == anchorManagerId) continue;
				remove.Add(m);
			}
		}

		if (remove.Count == 0) return;
		db.ProjectMembers.RemoveRange(remove);
		db.SaveChanges();
		Console.WriteLine($"[seed] снято авто-участников ProjectMembers: {remove.Count}");
	}
}