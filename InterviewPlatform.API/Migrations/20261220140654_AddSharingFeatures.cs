using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace InterviewPlatform.API.Migrations
{
    /// <inheritdoc />
    public partial class AddSharingFeatures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ReferredByUserId",
                table: "Users",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowOnLeaderboard",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: true); // existing users are on the leaderboard by default (opt-out)

            migrationBuilder.AddColumn<int>(
                name: "ChallengeOfSessionId",
                table: "InterviewSessions",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_ReferredByUserId",
                table: "Users",
                column: "ReferredByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_InterviewSessions_ChallengeOfSessionId",
                table: "InterviewSessions",
                column: "ChallengeOfSessionId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_ReferredByUserId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_InterviewSessions_ChallengeOfSessionId",
                table: "InterviewSessions");

            migrationBuilder.DropColumn(
                name: "ReferredByUserId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ShowOnLeaderboard",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ChallengeOfSessionId",
                table: "InterviewSessions");
        }
    }
}
