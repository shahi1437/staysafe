using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Domain.Entities.Bookings;

public class RentalAgreement : BaseEntity
{
    public Guid BookingId { get; set; }
    public Booking Booking { get; set; } = null!;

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

    public bool IsSignedByOwner { get; set; } = true;
    public bool IsSignedByTenant { get; set; } = false;
    public bool IsSigned { get; set; } = false;
    public DateTime? SignedAt { get; set; }
    public string? DocumentUrl { get; set; }
}
