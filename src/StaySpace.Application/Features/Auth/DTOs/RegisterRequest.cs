using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Auth.DTOs;

public class RegisterRequest
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Seeker;

    // Optional Police registration metadata (Admin verifies before access is granted)
    public string? BadgeNumber { get; set; }
    public string? Rank { get; set; }
    public string? ThanaName { get; set; }
    public string? District { get; set; }
}

