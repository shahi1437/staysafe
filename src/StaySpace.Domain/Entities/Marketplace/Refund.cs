using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Marketplace;

public class Refund : BaseEntity
{
    public Guid AdvertisementId { get; set; }
    public Advertisement Advertisement { get; set; } = null!;

    public Guid OwnerId { get; set; }
    public decimal TotalPaidAmount { get; set; }
    public int TotalDays { get; set; }
    public int UsedDays { get; set; }
    public int RemainingDays { get; set; }
    public decimal RefundAmount { get; set; }

    // Status: Pending | Processed | Rejected
    public string Status { get; set; } = "Pending";
    public string Reason { get; set; } = string.Empty;
    public Guid? ProcessedByAdminId { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public string? AdminNote { get; set; }
}
