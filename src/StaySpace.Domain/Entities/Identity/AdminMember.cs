using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Identity;

/// <summary>
/// Marks an administrator who was added by the main administrator. An administrator without such a record is the main one.
/// </summary>
public class AdminMember : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid AddedById { get; set; }
    public DateTime? LastApprovedAt { get; set; }
}
