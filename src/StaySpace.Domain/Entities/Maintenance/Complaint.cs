using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Maintenance;

public class Complaint : BaseEntity
{
    public Guid TenantId { get; set; }
    public ApplicationUser Tenant { get; set; } = null!;

    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public string Category { get; set; } = "Other";
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public ComplaintStatus Status { get; set; } = ComplaintStatus.Pending;

    public DateTime? ResolvedAt { get; set; }
    public string? ResolutionNotes { get; set; }
}

