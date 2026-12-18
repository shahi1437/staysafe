using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Audit;

/// <summary>One sign-in. Kept for ninety days; the network address is stored without its last part.</summary>
public class SignInRecord : BaseEntity
{
    public Guid? UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public bool Success { get; set; }
    public string Device { get; set; } = string.Empty;
    public string Network { get; set; } = string.Empty;
}
