using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Auth.DTOs;

public class UserDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public string? AvatarUrl { get; set; }
    public bool IsEmailVerified { get; set; }
}

public class AuthResponse
{
    public UserDto User { get; set; } = null!;
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public bool RequiresEmailVerification { get; set; }
    public string? VerificationHint { get; set; }
    public string? DevOtpPreview { get; set; }
}

