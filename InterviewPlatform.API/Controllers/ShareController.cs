using System.Globalization;
using System.Net;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using InterviewPlatform.API.Data;
using InterviewPlatform.API.Services;

namespace InterviewPlatform.API.Controllers;

/// <summary>
/// Public scorecard page for LinkedIn/WhatsApp link previews. Vercel rewrites prepfinity.co/s/{token}
/// here because crawlers don't run the SPA's JS. Humans get bounced to signup with the sharer's referral code.
/// No rate limit: the HMAC is checked before any DB hit, and a hit is one PK lookup.
/// </summary>
[ApiController]
[Route("api/share")]
public class ShareController : ControllerBase
{
    private const string Site = "https://prepfinity.co";
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public ShareController(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    [HttpGet("{token}")]
    public async Task<IActionResult> Scorecard(string token)
    {
        var secret = _config["Jwt:Secret"]!;
        if (!ShareTokens.TryVerify(token, "s", secret, out var sessionId))
            return Redirect(Site);

        var s = await _db.InterviewSessions.AsNoTracking()
            .Where(x => x.Id == sessionId && x.Status == "Completed" && x.OverallScore != null)
            .Select(x => new { x.UserId, x.RoundType, x.Technology, x.OverallScore, x.PersonaName })
            .FirstOrDefaultAsync();
        if (s == null) return Redirect(Site);

        var round = RoundLabel(s.RoundType, s.Technology);
        var score = s.OverallScore!.Value.ToString("0.0", CultureInfo.InvariantCulture);
        var persona = s.PersonaName; // only voice sessions have a named persona
        var title = $"Scored {score}/10 on a {round} mock interview" + (persona != null ? $" with {persona}" : "");
        const string desc = "Practice with an AI interviewer — voice or text, scored in real time. Try this round free on Prepfinity.";
        var target = $"{Site}/register?ref={Uri.EscapeDataString(ShareTokens.Sign(s.UserId, "r", secret))}"
                     + (s.RoundType != null ? $"&round={Uri.EscapeDataString(s.RoundType)}" : "");

        // Per-score preview image, rendered by the Vercel edge function in client/api/og.tsx.
        var image = $"{Site}/api/og?score={score}&round={Uri.EscapeDataString(round)}"
                    + (persona != null ? $"&persona={persona}" : "");

        string E(string v) => WebUtility.HtmlEncode(v);
        var html = $"""
            <!doctype html><html lang="en"><head><meta charset="utf-8">
            <title>{E(title)}</title>
            <meta property="og:type" content="website">
            <meta property="og:site_name" content="Prepfinity">
            <meta property="og:title" content="{E(title)}">
            <meta property="og:description" content="{E(desc)}">
            <meta property="og:image" content="{E(image)}">
            <meta property="og:image:width" content="1200">
            <meta property="og:image:height" content="630">
            <meta property="og:url" content="{Site}/s/{E(token)}">
            <meta name="twitter:card" content="summary_large_image">
            <meta http-equiv="refresh" content="0;url={E(target)}">
            </head><body><a href="{E(target)}">{E(title)} — try this round</a></body></html>
            """;
        Response.Headers.CacheControl = "public, max-age=3600";
        return Content(html, "text/html; charset=utf-8");
    }

    /// <summary>Public info for the /challenge/{token} landing page. Name is first name + last initial only.</summary>
    [HttpGet("challenge/{token}")]
    public async Task<IActionResult> Challenge(string token)
    {
        if (!ShareTokens.TryVerify(token, "c", _config["Jwt:Secret"]!, out var sessionId))
            return NotFound(new { success = false, message = "This challenge link is invalid." });

        var s = await _db.InterviewSessions.AsNoTracking()
            .Where(x => x.Id == sessionId && x.Status == "Completed" && x.OverallScore != null)
            .Select(x => new { x.User.FullName, x.UserId, x.RoundType, x.Technology, x.ExperienceLevel, x.OverallScore,
                               Questions = x.Messages.Where(m => m.Role == "interviewer" && m.QuestionNumber != null)
                                                     .Select(m => m.QuestionNumber).Distinct().Count() })
            .FirstOrDefaultAsync();
        if (s == null) return NotFound(new { success = false, message = "This challenge is no longer available." });

        return Ok(new
        {
            challengerName = Models.User.PublicName(s.FullName),
            score = s.OverallScore,
            round = RoundLabel(s.RoundType, s.Technology),
            experienceLevel = s.ExperienceLevel,
            totalQuestions = s.Questions,
            referralCode = ShareTokens.Sign(s.UserId, "r", _config["Jwt:Secret"]!)
        });
    }

    internal static string RoundLabel(string? roundType, string technology) => roundType switch
    {
        "dsa" => "DSA",
        "system_design" => "System Design",
        "hr" => "HR",
        "resume" => "Resume Deep Dive",
        _ => technology
    };
}
