namespace StaySpace.Application.Features.Auth.DTOs;

public class VerifyEmailOtpRequest
{
    public string Email { get; set; } = string.Empty;
    public string OtpCode { get; set; } = string.Empty;
}

public class ResendEmailOtpRequest
{
    public string Email { get; set; } = string.Empty;
}

public class ForgotPasswordRequest
{
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordRequest
{
    public string Email { get; set; } = string.Empty;
    public string OtpCode { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public class OtpDispatchResponse
{
    public string Email { get; set; } = string.Empty;
    public bool Dispatched { get; set; }
    public int ExpiresInMinutes { get; set; } = 10;
    public string Message { get; set; } = string.Empty;
    public string? DevOtpPreview { get; set; }
}
