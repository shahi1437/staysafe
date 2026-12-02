namespace StaySpace.Application.Features.Billing.DTOs;

public class RentalAgreementDto
{
    public Guid Id { get; set; }
    public string AgreementNumber { get; set; } = string.Empty;
    public string PropertyName { get; set; } = string.Empty;
    public string PropertyAddress { get; set; } = string.Empty;
    public string TenantName { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string RoomNumber { get; set; } = string.Empty;
    public string SeatLabel { get; set; } = string.Empty;
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsSignedByOwner { get; set; }
    public bool IsSignedByTenant { get; set; }
    public bool IsSigned { get; set; }
    public DateTime? SignedAt { get; set; }
    public string? TermsAndConditions { get; set; }
}
