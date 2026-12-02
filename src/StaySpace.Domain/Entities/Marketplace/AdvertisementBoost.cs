using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Marketplace;

public class AdvertisementBoost : BaseEntity
{
    public Guid AdvertisementId { get; set; }
    public Advertisement Advertisement { get; set; } = null!;

    public Guid OwnerId { get; set; }
    public string BoostPlanName { get; set; } = "Campus Spotlight";
    public int BoostDays { get; set; } = 7;
    public int PriorityScore { get; set; } = 10;
    public decimal TotalCost { get; set; }

    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime EndDate { get; set; } = DateTime.UtcNow.AddDays(7);

    public bool IsPaid { get; set; } = false;
    public bool IsActive { get; set; } = false;
}
