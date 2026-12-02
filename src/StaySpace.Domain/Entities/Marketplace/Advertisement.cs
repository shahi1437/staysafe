using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Marketplace;

public class Advertisement : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    public decimal MonthlyRent { get; set; }
    public decimal GasBill { get; set; }
    public decimal WaterBill { get; set; }
    public decimal SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }

    public int DurationDays { get; set; } = 30;
    public decimal PackageFee { get; set; } = 500m;
    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime EndDate { get; set; } = DateTime.UtcNow.AddDays(30);

    // Status: PendingModeration | Active | Expired | Removed | Rejected
    public string Status { get; set; } = "PendingModeration";
    public bool IsApprovedByAdmin { get; set; } = false;
    public bool IsBoosted { get; set; } = false;
    public DateTime? BoostExpiresAt { get; set; }
    public int BoostPriority { get; set; } = 0;

    public ICollection<AdvertisementBoost> Boosts { get; set; } = new List<AdvertisementBoost>();
    public ICollection<AdvertisementPayment> Payments { get; set; } = new List<AdvertisementPayment>();
    public ICollection<Refund> Refunds { get; set; } = new List<Refund>();
}
