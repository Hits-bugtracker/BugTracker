using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BugTracker.Migrations
{
    /// <inheritdoc />
    public partial class MoveRolesToProjectMembers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Role",
                table: "Users");

            migrationBuilder.AddColumn<string>(
                name: "Roles",
                table: "ProjectMembers",
                type: "character(3)",
                fixedLength: true,
                maxLength: 3,
                nullable: false,
                defaultValue: "000");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectMembers_OneLeadPerProject",
                table: "ProjectMembers",
                column: "ProjectId",
                unique: true,
                filter: "\"Roles\" LIKE '1__'");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ProjectMembers_Roles",
                table: "ProjectMembers",
                sql: "\"Roles\" ~ '^[01]{3}$'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ProjectMembers_OneLeadPerProject",
                table: "ProjectMembers");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ProjectMembers_Roles",
                table: "ProjectMembers");

            migrationBuilder.DropColumn(
                name: "Roles",
                table: "ProjectMembers");

            migrationBuilder.AddColumn<string>(
                name: "Role",
                table: "Users",
                type: "text",
                nullable: false,
                defaultValue: "");
        }
    }
}
