using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Marketplace.DTOs;

public class CreateAdvertisementDto
{
    public Guid PropertyId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal MonthlyRent { get; set; }
    public decimal GasBill { get; set; }
    public decimal WaterBill { get; set; }
    public decimal SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }
    public int DurationDays { get; set; } = 30;
}

public class ExtendAdvertisementDto
{
    public int AdditionalDays { get; set; } = 15;
}

public class CreateBoostDto
{
    public string BoostPlanName { get; set; } = "Campus Spotlight"; // Campus Spotlight (7d/499) | Featured Banner (14d/899) | Top National (30d/1499)
    public int BoostDays { get; set; } = 7;
}

public class RemoveAdvertisementDto
{
    public string Reason { get; set; } = "Unit rented / Owner requested early removal";
}

public class ProcessRefundDto
{
    public string Status { get; set; } = "Processed"; // Processed | Rejected
    public string? AdminNote { get; set; }
}

public class AdvertisementPaymentDto
{
    public Guid Id { get; set; }
    public Guid AdvertisementId { get; set; }
    public string AdvertisementTitle { get; set; } = string.Empty;
    public string PaymentType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string TransactionId { get; set; } = string.Empty;
    public string ReceiptNumber { get; set; } = string.Empty;
    public DateTime PaidAt { get; set; }
}

public class RefundDto
{
    public Guid Id { get; set; }
    public Guid AdvertisementId { get; set; }
    public string AdvertisementTitle { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public decimal TotalPaidAmount { get; set; }
    public int TotalDays { get; set; }
    public int UsedDays { get; set; }
    public int RemainingDays { get; set; }
    public decimal RefundAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public string? AdminNote { get; set; }
}

public class AdvertisementDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string PropertyCity { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal MonthlyRent { get; set; }
    public decimal GasBill { get; set; }
    public decimal WaterBill { get; set; }
    public decimal SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }

    public int DurationDays { get; set; }
    public decimal PackageFee { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int RemainingDays { get; set; }

    public string Status { get; set; } = string.Empty;
    public bool IsApprovedByAdmin { get; set; }
    public bool IsBoosted { get; set; }
    public DateTime? BoostExpiresAt { get; set; }
    public int BoostPriority { get; set; }
    public DateTime CreatedAt { get; set; }
}
