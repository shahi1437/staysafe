using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Bookings;

public class RentalAgreement : BaseEntity
{
    public Guid? BookingId { get; set; }
    public Booking? Booking { get; set; }

    public Guid? PropertyId { get; set; }
    public Property? Property { get; set; }

    public Guid TenantId { get; set; }
    public ApplicationUser Tenant { get; set; } = null!;

    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public string AgreementNumber { get; set; } = string.Empty;
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }

    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string? TermsAndConditions { get; set; }
    public string? OwnerResponsibilities { get; set; }
    public string? TenantResponsibilities { get; set; }

    // Lifecycle: Draft, PendingSignature, PartiallySigned, FullySigned, Active, Expired, Cancelled
    public string Status { get; set; } = "Draft";
    public int VersionNumber { get; set; } = 1;
    public string? DocumentHash { get; set; }
    public string? QrVerificationCode { get; set; }

    public bool IsSignedByOwner { get; set; } = false;
    public DateTime? OwnerSignedAt { get; set; }
    public string? OwnerSignedIp { get; set; }

    public bool IsSignedByTenant { get; set; } = false;
    public DateTime? TenantSignedAt { get; set; }
    public string? TenantSignedIp { get; set; }

    public bool IsSigned { get; set; } = false;
    public DateTime? SignedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? RevocationReason { get; set; }
    public string? DocumentUrl { get; set; }
}
