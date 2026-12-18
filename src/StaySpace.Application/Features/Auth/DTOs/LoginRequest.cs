namespace StaySpace.Application.Features.Auth.DTOs;

public class LoginRequest
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    /// <summary>Six digits from an authenticator app, for administrators who switched it on.</summary>
    public string? Code { get; set; }
    /// <summary>For an added administrator: the six digits that the main administrator received by email.</summary>
    public string? OwnerCode { get; set; }
    /// <summary>For a police officer or the main administrator: the six digits sent to their own email.</summary>
    public string? EmailCode { get; set; }
}

