using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Identity;

public class TenantProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string NidNumber { get; set; } = string.Empty;
    public string FatherOrMotherName { get; set; } = string.Empty;
    public string PermanentAddress { get; set; } = string.Empty;
    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string OccupationOrInstitution { get; set; } = string.Empty;
    public DateTime? DateOfBirth { get; set; }

    // VerificationStatus: Unverified | Pending | Verified | Rejected
    public string VerificationStatus { get; set; } = "Unverified";
    public string? AdminNote { get; set; }
    public DateTime? VerifiedAt { get; set; }
}

public class TenantDocument : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    // DocumentType: NID_Front | NID_Back | StudentID | Passport | ProfilePhoto
    public string DocumentType { get; set; } = "NID_Front";
    public string FileUrl { get; set; } = string.Empty;
    public string? DocumentNumber { get; set; }

    // VerificationStatus: Pending | Verified | Rejected
    public string VerificationStatus { get; set; } = "Pending";
    public string? AdminNote { get; set; }
}

public class TenantOccupancyHistory : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid? RoomId { get; set; }
    public Guid? SeatId { get; set; }
    public string? RoomNumber { get; set; }
    public string? SeatLabel { get; set; }

    // Optional link to registered account (supports manual walk-in tenants without an online login too)
    public Guid? TenantUserId { get; set; }
    public ApplicationUser? TenantUser { get; set; }

    public string TenantFullName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;
    public string? TenantEmail { get; set; }
    public string TenantNidNumber { get; set; } = string.Empty;
    public string? PermanentAddress { get; set; }
    public string? EmergencyContactPhone { get; set; }

    public decimal MonthlyRent { get; set; }
    public DateTime MoveInDate { get; set; } = DateTime.UtcNow;
    public DateTime? MoveOutDate { get; set; }

    // Status: Active | CheckedOut
    public string Status { get; set; } = "Active";
    public string? Notes { get; set; }
}
