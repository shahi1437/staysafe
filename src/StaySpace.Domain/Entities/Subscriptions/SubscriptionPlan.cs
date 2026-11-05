using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Subscriptions;

public class SubscriptionPlan : BaseEntity
{
    public string Name { get; set; } = string.Empty; // Free, Pro, Enterprise
    public int MaxProperties { get; set; } = 1;
    public int MaxRooms { get; set; } = 5;
    public decimal MonthlyPrice { get; set; } = 0;
    public decimal PlatformCommissionPct { get; set; } = 5.0m;
    public bool IsActive { get; set; } = true;
}

