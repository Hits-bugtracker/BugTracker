using Microsoft.EntityFrameworkCore;
using BugTracker.Models;

namespace BugTracker.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users { get; set; }
    public DbSet<Project> Projects { get; set; }
    public DbSet<Ticket> Tickets { get; set; }
    public DbSet<Solution> Solutions { get; set; }
    public DbSet<ProjectMember> ProjectMembers { get; set; }
    public DbSet<TicketAuditLog> TicketAuditLogs { get; set; }
    public DbSet<TicketAttachment> TicketAttachments { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ProjectMember>(e =>
        {
            e.HasKey(x => new { x.ProjectId, x.UserId });
            e.HasOne(x => x.Project).WithMany(p => p.Members).HasForeignKey(x => x.ProjectId);
            e.HasOne(x => x.User).WithMany(u => u.ProjectMemberships).HasForeignKey(x => x.UserId);
            e.Property(x => x.Roles)
                .HasMaxLength(3)
                .IsFixedLength()
                .IsRequired()
                .HasDefaultValue("000");
            e.HasIndex(x => x.ProjectId)
                .IsUnique()
                .HasDatabaseName("IX_ProjectMembers_OneLeadPerProject")
                .HasFilter("\"Roles\" LIKE '1__'");
            e.ToTable(t => t.HasCheckConstraint(
                "CK_ProjectMembers_Roles",
                "\"Roles\" ~ '^[01]{3}$'"));
        });

        modelBuilder.Entity<Ticket>(e =>
        {
            e.HasOne(t => t.Author).WithMany().HasForeignKey(t => t.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);
            e.HasOne(t => t.Assigner).WithMany().HasForeignKey(t => t.AssignerId)
                .OnDelete(DeleteBehavior.SetNull);
            e.HasOne(t => t.Assignee).WithMany().HasForeignKey(t => t.AssigneeId)
                .OnDelete(DeleteBehavior.SetNull);
            e.HasOne(t => t.Project).WithMany(p => p.Tickets).HasForeignKey(t => t.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Solution>(e =>
        {
            e.HasOne(s => s.Author).WithMany().HasForeignKey(s => s.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);
            e.HasOne(s => s.Ticket).WithMany(t => t.Solutions).HasForeignKey(s => s.TicketId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TicketAuditLog>(e =>
        {
            e.HasOne(a => a.Ticket).WithMany(t => t.AuditLogs).HasForeignKey(a => a.TicketId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasOne(a => a.Actor).WithMany().HasForeignKey(a => a.ActorId)
                .OnDelete(DeleteBehavior.SetNull);
            e.HasIndex(a => a.TicketId);
        });

        modelBuilder.Entity<TicketAttachment>(e =>
        {
            e.HasOne(a => a.Ticket).WithMany(t => t.Files).HasForeignKey(a => a.TicketId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasOne(a => a.AuditLog).WithMany(a => a.Attachments).HasForeignKey(a => a.TicketAuditLogId)
                .OnDelete(DeleteBehavior.SetNull);
            e.HasOne(a => a.UploadedBy).WithMany().HasForeignKey(a => a.UploadedById)
                .OnDelete(DeleteBehavior.SetNull);
            e.Property(a => a.OriginalFileName).HasMaxLength(255);
            e.Property(a => a.StoredFileName).HasMaxLength(255);
            e.Property(a => a.ContentType).HasMaxLength(100);
            e.HasIndex(a => a.StoredFileName).IsUnique();
            e.HasIndex(a => a.TicketId);
            e.HasIndex(a => a.TicketAuditLogId);
        });
    }
}
