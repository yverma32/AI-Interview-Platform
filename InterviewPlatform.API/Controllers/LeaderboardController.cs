using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using InterviewPlatform.API.Data;
using InterviewPlatform.API.Services;

namespace InterviewPlatform.API.Controllers;

/// <summary>
/// Weekly public challenge ("System Design Sunday" etc.): best score per user this week (Mon 00:00 IST),
/// per round type. Logged-in only; names are first name + last initial; users can opt out.
/// </summary>
[ApiController]
[Route("api/leaderboard")]
[Authorize]
[EnableRateLimiting("api")]
public class LeaderboardController : ControllerBase
{
    private static readonly HashSet<string> Rounds = new() { "dsa", "system_design", "tech", "hr", "resume" };
    private static readonly TimeSpan Ist = TimeSpan.FromHours(5.5);
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public LeaderboardController(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    public static DateTime WeekStartUtc(DateTime utcNow)
    {
        var ist = utcNow + Ist;
        var mondayIst = ist.Date.AddDays(-(((int)ist.DayOfWeek + 6) % 7));
        return DateTime.SpecifyKind(mondayIst - Ist, DateTimeKind.Utc);
    }

    [HttpGet]
    public async Task<IActionResult> Weekly([FromQuery] string round = "system_design")
    {
        if (!Rounds.Contains(round)) return BadRequest(new { success = false, message = "Unknown round." });
        var weekStart = WeekStartUtc(DateTime.UtcNow);
        var me = UserId;

        // ponytail: ranks the whole week in memory — fine for thousands of rows/week; move to a SQL window function past that
        var best = await _db.InterviewSessions
            .Where(s => s.Status == "Completed" && s.OverallScore != null && s.CompletedAt >= weekStart
                        && s.RoundType == round && s.User.Role != "Candidate"
                        && (s.User.ShowOnLeaderboard || s.UserId == me))
            .GroupBy(s => new { s.UserId, s.User.FullName, s.User.ShowOnLeaderboard })
            .Select(g => new { g.Key.UserId, g.Key.FullName, g.Key.ShowOnLeaderboard, Score = g.Max(s => s.OverallScore!.Value) })
            .ToListAsync();

        var ranked = best.Where(b => b.ShowOnLeaderboard).OrderByDescending(b => b.Score)
            .Select((b, i) => new { Rank = i + 1, b.UserId, Name = Models.User.PublicName(b.FullName), b.Score })
            .ToList();
        var mine = ranked.FirstOrDefault(r => r.UserId == me);
        var myScore = best.FirstOrDefault(b => b.UserId == me)?.Score;
        var showOnLeaderboard = await _db.Users.Where(u => u.Id == me).Select(u => u.ShowOnLeaderboard).FirstAsync();

        // Scorecard link for "Share my rank": the user's best session on this board this week.
        var myBestSessionId = myScore == null ? (int?)null : await _db.InterviewSessions
            .Where(s => s.UserId == me && s.Status == "Completed" && s.RoundType == round
                        && s.CompletedAt >= weekStart && s.OverallScore == myScore)
            .Select(s => (int?)s.Id)
            .FirstOrDefaultAsync();

        return Ok(new
        {
            round,
            weekStart,
            weekEnd = weekStart.AddDays(7),
            participants = ranked.Count,
            entries = ranked.Take(20).Select(r => new { r.Rank, r.Name, r.Score, isMe = r.UserId == me }),
            myRank = mine?.Rank,
            myScore,
            myShareToken = myBestSessionId is { } id ? ShareTokens.Sign(id, "s", _config["Jwt:Secret"]!) : null,
            showOnLeaderboard
        });
    }

    public record VisibilityRequest(bool Show);

    [HttpPut("visibility")]
    public async Task<IActionResult> SetVisibility([FromBody] VisibilityRequest request)
    {
        await _db.Users.Where(u => u.Id == UserId)
            .ExecuteUpdateAsync(u => u.SetProperty(x => x.ShowOnLeaderboard, request.Show));
        return Ok(new { success = true, showOnLeaderboard = request.Show });
    }
}
