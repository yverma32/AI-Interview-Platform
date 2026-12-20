using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using InterviewPlatform.API.Services;

namespace InterviewPlatform.API.Controllers;

/// <summary>
/// Free, no-signup tools that bring people into the product. Anonymous → CSRF-exempt (no session to protect),
/// capped per IP by the "tools" rate-limit policy and globally per day below, so a script can't run up the OpenAI bill.
/// </summary>
[ApiController]
[Route("api/tools")]
public class ToolsController : ControllerBase
{
    private const int DailyGlobalCap = 300;
    // ponytail: in-memory daily counter — correct because Cloud Run runs max-instances=1; move to Redis if that changes
    private static readonly object Gate = new();
    private static DateOnly _day;
    private static int _usedToday;

    private readonly IAIService _ai;
    private readonly ILogger<ToolsController> _logger;

    public ToolsController(IAIService ai, ILogger<ToolsController> logger)
    {
        _ai = ai;
        _logger = logger;
    }

    public static bool TryTakeDailySlot(DateOnly today, int cap)
    {
        lock (Gate)
        {
            if (_day != today) { _day = today; _usedToday = 0; }
            if (_usedToday >= cap) return false;
            _usedToday++;
            return true;
        }
    }

    /// <summary>Resume roast: multipart "file" (PDF/DOCX, ≤5 MB) or form field "text" (pasted resume).</summary>
    [HttpPost("resume-roast")]
    [EnableRateLimiting("tools")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> ResumeRoast([FromForm] IFormFile? file, [FromForm] string? text)
    {
        string resumeText;
        try
        {
            resumeText = file != null ? ResumeService.ReadFileText(file) : (text ?? "").Trim();
        }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
        {
            return BadRequest(new { success = false, message = ex.Message });
        }

        if (resumeText.Length < 200)
            return BadRequest(new { success = false, message = "That's too short to roast — paste your full resume (at least a few lines)." });

        if (!TryTakeDailySlot(DateOnly.FromDateTime(DateTime.UtcNow), DailyGlobalCap))
            return StatusCode(503, new { success = false, message = "The roaster is overheated for today — try again tomorrow, or sign up for a full mock interview." });

        var json = await _ai.RoastResumeAsync(resumeText);
        _logger.LogInformation("Resume roast served ({Chars} chars)", resumeText.Length);
        return Content(json, "application/json");
    }
}
