using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ronaldo.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class HabitMeters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "EveryAmount",
                table: "Habits",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "EveryMonths",
                table: "Habits",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "MeterId",
                table: "Habits",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "StartValue",
                table: "Habits",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Value",
                table: "HabitChecks",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Meters",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Unit = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    LastAskDate = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Readings = table.Column<string>(type: "jsonb", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Meters", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Meters_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Habits_MeterId",
                table: "Habits",
                column: "MeterId");

            migrationBuilder.CreateIndex(
                name: "IX_Meters_UserId",
                table: "Meters",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_Habits_Meters_MeterId",
                table: "Habits",
                column: "MeterId",
                principalTable: "Meters",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Habits_Meters_MeterId",
                table: "Habits");

            migrationBuilder.DropTable(
                name: "Meters");

            migrationBuilder.DropIndex(
                name: "IX_Habits_MeterId",
                table: "Habits");

            migrationBuilder.DropColumn(
                name: "EveryAmount",
                table: "Habits");

            migrationBuilder.DropColumn(
                name: "EveryMonths",
                table: "Habits");

            migrationBuilder.DropColumn(
                name: "MeterId",
                table: "Habits");

            migrationBuilder.DropColumn(
                name: "StartValue",
                table: "Habits");

            migrationBuilder.DropColumn(
                name: "Value",
                table: "HabitChecks");
        }
    }
}
