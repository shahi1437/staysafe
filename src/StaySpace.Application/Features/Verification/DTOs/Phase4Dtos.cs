namespace StaySpace.Application.Features.Verification.DTOs;

public class TenantProfileDto
{
    public Guid? Id { get; set; }
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string NidNumber { get; set; } = string.Empty;
    public string FatherOrMotherName { get; set; } = string.Empty;
    public string PermanentAddress { get; set; } = string.Empty;
    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string OccupationOrInstitution { get; set; } = string.Empty;
    public DateTime? DateOfBirth { get; set; }
    public string VerificationStatus { get; set; } = "Unverified";
    public string? AdminNote { get; set; }
    public DateTime? VerifiedAt { get; set; }
}

public class UpsertTenantProfileDto
{
    public string NidNumber { get; set; } = string.Empty;
    public string FatherOrMotherName { get; set; } = string.Empty;
    public string PermanentAddress { get; set; } = string.Empty;
    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string OccupationOrInstitution { get; set; } = string.Empty;
    public DateTime? DateOfBirth { get; set; }
}

public class TenantDocumentDto
{
    public Guid Id { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string FileUrl { get; set; } = string.Empty;
    public string? DocumentNumber { get; set; }
    public string VerificationStatus { get; set; } = string.Empty;
    public string? AdminNote { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AddTenantDocumentDto
{
    public string DocumentType { get; set; } = "NID_Front";
    public string FileUrl { get; set; } = string.Empty;
    public string? DocumentNumber { get; set; }
    /// <summary>The person read what happens with the document and agreed.</summary>
    public bool Consent { get; set; }
}

public class TenantOccupancyHistoryDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyAddress { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string PropertyCity { get; set; } = string.Empty;
    public string? HouseHoldingNumber { get; set; }
    public Guid? RoomId { get; set; }
    public Guid? SeatId { get; set; }
    public string? RoomNumber { get; set; }
    public string? SeatLabel { get; set; }
    public Guid? TenantUserId { get; set; }
    public string TenantFullName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;
    public string? TenantEmail { get; set; }
    public string TenantNidNumber { get; set; } = string.Empty;
    public string? PermanentAddress { get; set; }
    public string? EmergencyContactPhone { get; set; }
    public string TenantVerificationStatus { get; set; } = "Unverified";
    public decimal MonthlyRent { get; set; }
    public DateTime MoveInDate { get; set; }
    public DateTime? MoveOutDate { get; set; }
    public string Status { get; set; } = "Active";
    public string? Notes { get; set; }
}

public class TenantComplianceDto
{
    public TenantProfileDto Profile { get; set; } = new();
    public List<TenantDocumentDto> Documents { get; set; } = new();
    public List<TenantOccupancyHistoryDto> ResidencyHistory { get; set; } = new();
}

public class OwnerCheckInTenantDto
{
    public Guid PropertyId { get; set; }
    public Guid? RoomId { get; set; }
    public Guid? SeatId { get; set; }
    public string TenantFullName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;
    public string? TenantEmail { get; set; }
    public string TenantNidNumber { get; set; } = string.Empty;
    public string? PermanentAddress { get; set; }
    public string? EmergencyContactPhone { get; set; }
    public decimal MonthlyRent { get; set; }
    public DateTime? MoveInDate { get; set; }
    public string? Notes { get; set; }
}

public class OwnerCheckOutDto
{
    public DateTime? MoveOutDate { get; set; }
    public string? Notes { get; set; }
}

public class PoliceOfficerProfileDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string BadgeNumber { get; set; } = string.Empty;
    public string Rank { get; set; } = string.Empty;
    public string ThanaName { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string VerificationStatus { get; set; } = string.Empty;
    public DateTime? VerifiedAt { get; set; }
    public string? AdminNote { get; set; }
    public int QueryCount { get; set; }
}

public class UpdatePoliceProfileDto
{
    public string BadgeNumber { get; set; } = string.Empty;
    public string Rank { get; set; } = string.Empty;
    public string ThanaName { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
}

public class PoliceSearchRequestDto
{
    public string QueryType { get; set; } = "All"; // All | NID | Phone | Property
    public string SearchQuery { get; set; } = string.Empty;
    public string CaseReferenceNumber { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
}

public class PoliceSearchMatchDto
{
    public string SourceType { get; set; } = "Tenancy"; // Tenancy | RegisteredProfile
    public string TenantFullName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;
    public string? TenantEmail { get; set; }
    public string NidNumber { get; set; } = string.Empty;
    public string PermanentAddress { get; set; } = string.Empty;
    public string? EmergencyContactPhone { get; set; }
    public string VerificationStatus { get; set; } = "Unverified";
    public List<TenantDocumentDto> Documents { get; set; } = new();

    public Guid? PropertyId { get; set; }
    public string? PropertyTitle { get; set; }
    public string? HouseHoldingNumber { get; set; }
    public string? PropertyAddress { get; set; }
    public string? RoomNumber { get; set; }
    public string? SeatLabel { get; set; }
    public string TenancyStatus { get; set; } = string.Empty;
    public DateTime? MoveInDate { get; set; }
    public DateTime? MoveOutDate { get; set; }

    public string? LandlordName { get; set; }
    public string? LandlordPhone { get; set; }
    public string? LandlordEmail { get; set; }
    public string? LandlordNid { get; set; }
}

public class PoliceSearchResponseDto
{
    public Guid AccessLogId { get; set; }
    public string CaseReferenceNumber { get; set; } = string.Empty;
    public DateTime LoggedAt { get; set; }
    public int TotalMatches { get; set; }
    public List<PoliceSearchMatchDto> Matches { get; set; } = new();
}

public class PoliceAccessLogDto
{
    public Guid Id { get; set; }
    public string OfficerEmail { get; set; } = string.Empty;
    public string BadgeNumber { get; set; } = string.Empty;
    public string ThanaName { get; set; } = string.Empty;
    public string QueryType { get; set; } = string.Empty;
    public string SearchQuery { get; set; } = string.Empty;
    public string CaseReferenceNumber { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public int MatchedCount { get; set; }
    public DateTime AccessedAt { get; set; }
}

public class ModerateVerificationDto
{
    public string Status { get; set; } = "Verified"; // Verified | Rejected
    public string? AdminNote { get; set; }
}

public class CreatePoliceOfficerDto
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string BadgeNumber { get; set; } = string.Empty;
    public string Rank { get; set; } = "Sub-Inspector";
    public string ThanaName { get; set; } = string.Empty;
    public string District { get; set; } = "Dhaka";
    public bool AutoVerify { get; set; } = true;
}

public class AdminTenantVerificationDto
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string NidNumber { get; set; } = string.Empty;
    public string FatherOrMotherName { get; set; } = string.Empty;
    public string PermanentAddress { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string VerificationStatus { get; set; } = "Unverified";
    public string? AdminNote { get; set; }
    public List<TenantDocumentDto> Documents { get; set; } = new();
}
