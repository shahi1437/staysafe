using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Police;

namespace StaySpace.Domain.Entities.Identity;

public class ApplicationUser : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Seeker;
    public string? AvatarUrl { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsVerified { get; set; } = false;
    public bool IsEmailVerified { get; set; } = true;
    public DateTime? EmailVerifiedAt { get; set; }
    /// <summary>Goes up when the password is reset, which ends every earlier sign-in.</summary>
    public int TokenVersion { get; set; }
    /// <summary>Set when an administrator switched on codes from an authenticator app.</summary>
    public string? TotpSecret { get; set; }

    // Navigation properties
    public OwnerKycDocument? KycDocument { get; set; }
    public TenantProfile? TenantProfile { get; set; }
    public PoliceOfficerProfile? PoliceProfile { get; set; }
    public ICollection<TenantDocument> TenantDocuments { get; set; } = new List<TenantDocument>();
    public ICollection<Property> OwnedProperties { get; set; } = new List<Property>();
    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();
}

