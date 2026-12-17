namespace StaySpace.Application.Features.Verification.DTOs;

public class OwnerVerificationDto
{
    public string NidNumber { get; set; } = string.Empty;
    public string? NidFrontUrl { get; set; }
    public string? NidBackUrl { get; set; }
    /// <summary>NotSubmitted | Pending | Verified | Rejected</summary>
    public string Status { get; set; } = "NotSubmitted";
    public string? RejectionReason { get; set; }
}

public class SubmitOwnerNidDto
{
    public string NidNumber { get; set; } = string.Empty;
    public string NidFrontUrl { get; set; } = string.Empty;
    public string NidBackUrl { get; set; } = string.Empty;
    /// <summary>The person read what happens with the document and agreed.</summary>
    public bool Consent { get; set; }
}
