using System.ComponentModel.DataAnnotations;

namespace InterviewPlatform.API.Models.DTOs;

public class RegisterRequest
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Name must be between 2 and 100 characters.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    [StringLength(256, ErrorMessage = "Email must not exceed 256 characters.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Password must be between 8 and 100 characters.")]
    [RegularExpression(@"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$",
        ErrorMessage = "Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character.")]
    public string Password { get; set; } = string.Empty;

    public string? ExperienceLevel { get; set; }
    public string? PreferredTechnologies { get; set; }

    [StringLength(40)]
    public string? ReferralCode { get; set; }
}

public class LoginRequest
{
    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Please enter a valid email address.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    public string Password { get; set; } = string.Empty;
}

/// <summary>
/// Auth response sent in the body. Tokens are also set as HttpOnly cookies for desktop.
/// AccessToken and RefreshToken are included in the body for mobile clients (iOS Safari, Chrome iOS)
/// where ITP blocks cross-site cookies — clients store these and send AccessToken as
/// Authorization: Bearer on every request, RefreshToken as X-Refresh-Token on refresh.
/// </summary>
public class AuthResponse
{
    public bool Success { get; set; }
    public UserProfile? User { get; set; }
    public string? Message { get; set; }
    public string? AccessToken { get; set; }
    public string? RefreshToken { get; set; }
}

public class UserProfile
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string? ExperienceLevel { get; set; }
    public string? PreferredTechnologies { get; set; }
    public int BasicCredits { get; set; }
    public int PremiumCredits { get; set; }
    public string ReferralCode { get; set; } = string.Empty;
}
