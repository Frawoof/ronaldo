using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ronaldo.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class DeadlineKindAndDigestMinute : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DailyDigestMinute",
                table: "Users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Kind",
                table: "Deadlines",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DailyDigestMinute",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Kind",
                table: "Deadlines");
        }
    }
}
