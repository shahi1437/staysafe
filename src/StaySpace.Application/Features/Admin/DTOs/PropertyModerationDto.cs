namespace StaySpace.Application.Features.Admin.DTOs;

public class PropertyModerationDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string PropertyType { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public DateTime SubmittedAt { get; set; }
    public string Status { get; set; } = "Pending";
    public bool IsPoliceVerified { get; set; }
    public DateTime? PoliceVerifiedAt { get; set; }
    public DateTime? PoliceVerificationExpiresAt { get; set; }
}

