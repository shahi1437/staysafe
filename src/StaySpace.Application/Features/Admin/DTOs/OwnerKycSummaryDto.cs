namespace StaySpace.Application.Features.Admin.DTOs;

public class OwnerKycSummaryDto
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string BusinessName { get; set; } = string.Empty;
    public string NidNumber { get; set; } = string.Empty;
    public string? NidDocumentUrl { get; set; }
    public string? NidBackDocumentUrl { get; set; }
    public string? RejectionReason { get; set; }
    public int PropertyCount { get; set; }
    public string VerificationStatus { get; set; } = "Pending";
    public DateTime SubmittedAt { get; set; }
}

