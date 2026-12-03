using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;

namespace StaySpace.Domain.Entities.Marketplace;

public class AdvertisementPayment : BaseEntity
{
    public Guid AdvertisementId { get; set; }
    public Advertisement Advertisement { get; set; } = null!;

    public Guid? AdvertisementBoostId { get; set; }
    public Guid PayerId { get; set; }

    // PaymentType: AdPublish | AdExtend | AdBoost
    public string PaymentType { get; set; } = "AdBoost";
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.DigitalPayment;
    public string TransactionId { get; set; } = string.Empty;
    public string ReceiptNumber { get; set; } = string.Empty;
    public DateTime PaidAt { get; set; } = DateTime.UtcNow;
}
