namespace StaySpace.Application.Features.Auth.DTOs;

public class LoginRequest
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    /// <summary>Six digits from an authenticator app, for administrators who switched it on.</summary>
    public string? Code { get; set; }
}

