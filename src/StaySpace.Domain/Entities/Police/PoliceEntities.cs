using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Domain.Entities.Police;

public class PoliceOfficerProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string BadgeNumber { get; set; } = string.Empty;
    public string Rank { get; set; } = "Sub-Inspector";
    public string ThanaName { get; set; } = string.Empty;
    public string District { get; set; } = "Dhaka";

    // VerificationStatus: Pending | Verified | Rejected
    public string VerificationStatus { get; set; } = "Pending";
    public Guid? VerifiedByAdminId { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public string? AdminNote { get; set; }
}

public class PoliceAccessRequest : BaseEntity
{
    public Guid OfficerUserId { get; set; }
    public ApplicationUser OfficerUser { get; set; } = null!;

    public string CaseReferenceNumber { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;

    // QueryType: All | NID | Phone | Property
    public string QueryType { get; set; } = "All";
    public string SearchQuery { get; set; } = string.Empty;
}

public class PoliceAccessLog : BaseEntity
{
    public Guid AccessRequestId { get; set; }
    public PoliceAccessRequest AccessRequest { get; set; } = null!;

    public Guid OfficerUserId { get; set; }
    public string OfficerEmail { get; set; } = string.Empty;
    public string BadgeNumber { get; set; } = string.Empty;
    public string ThanaName { get; set; } = string.Empty;
    public string QueryType { get; set; } = string.Empty;
    public string SearchQuery { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public int MatchedCount { get; set; }
    public DateTime AccessedAt { get; set; } = DateTime.UtcNow;
}
