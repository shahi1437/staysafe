namespace StaySpace.Application.Features.Community.DTOs;

// ---- Roommate matching ----
public class RoommateProfileDto
{
    public string Gender { get; set; } = "Male";
    public int SleepSchedule { get; set; } = 2;
    public int FoodHabit { get; set; } = 3;
    public bool Smokes { get; set; }
    public bool AcceptsSmoker { get; set; }
    public int StudyHabit { get; set; } = 2;
    public int Cleanliness { get; set; } = 3;
    public string PreferredArea { get; set; } = string.Empty;
    public decimal? MaxBudget { get; set; }
    public string Bio { get; set; } = string.Empty;
    public bool IsVisible { get; set; } = true;
}

public class RoommateMatchDto
{
    public Guid UserId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public int Score { get; set; }
    public RoommateProfileDto Profile { get; set; } = new();
    /// <summary>None | Sent | Received | Accepted | Declined</summary>
    public string RequestStatus { get; set; } = "None";
}

public class RoommateRequestDto
{
    public Guid Id { get; set; }
    public bool IsIncoming { get; set; }
    public string OtherName { get; set; } = string.Empty;
    public string? OtherPhone { get; set; }
    public string? OtherEmail { get; set; }
    public string Message { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public DateTime CreatedAt { get; set; }
}

public class SendRoommateRequestDto
{
    public Guid ToUserId { get; set; }
    public string? Message { get; set; }
}

// ---- Neighbourhood Q&A ----
public class QuestionDto
{
    public Guid Id { get; set; }
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public bool CanDelete { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<AnswerDto> Answers { get; set; } = new();
}

public class AnswerDto
{
    public Guid Id { get; set; }
    public string Body { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public string AuthorRole { get; set; } = string.Empty;
    public bool CanDelete { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateQuestionDto
{
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
}

public class CreateAnswerDto
{
    public string Body { get; set; } = string.Empty;
}

// ---- Visits ----
public class VisitSlotDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyAddress { get; set; } = string.Empty;
    public DateTime StartsAt { get; set; }
    public int DurationMinutes { get; set; }
    public string Status { get; set; } = "Open";
    public string? VisitorName { get; set; }
    public bool IsMine { get; set; }
    /// <summary>Both sides compare this at the door.</summary>
    public string? MeetCode { get; set; }
}

public class CreateVisitSlotDto
{
    public Guid PropertyId { get; set; }
    public DateTime StartsAt { get; set; }
    public int DurationMinutes { get; set; } = 30;
}

// ---- Rent insights ----
public class RentIndexRowDto
{
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string RentalTarget { get; set; } = string.Empty;
    public int SampleSize { get; set; }
    public bool HasEnoughData { get; set; }
    public decimal? AverageRent { get; set; }
    public decimal? MedianRent { get; set; }
    public decimal? LowestRent { get; set; }
    public decimal? HighestRent { get; set; }
    public List<RentTrendPointDto> Trend { get; set; } = new();
}

public class RentTrendPointDto
{
    public string Month { get; set; } = string.Empty; // yyyy-MM
    public int SampleSize { get; set; }
    public decimal? AverageRent { get; set; }
}

public class ListingInsightDto
{
    public decimal? TypicalRent { get; set; }
    public int SampleSize { get; set; }
    public string ComparedWith { get; set; } = string.Empty;
    public bool IsUnusuallyLow { get; set; }
    public int? OwnerReplyMinutes { get; set; }
    public int OwnerReplySamples { get; set; }
}

public class SiteStatsDto
{
    public int Listings { get; set; }
    public int VerifiedOwners { get; set; }
    public int Residents { get; set; }
    public int FreeUnits { get; set; }
}

public class AreaSummaryDto
{
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public int ListingCount { get; set; }
}

// ---- Scam review ----
public class ScamFlagDto
{
    public Guid PropertyId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public decimal BaseRent { get; set; }
    public bool IsApproved { get; set; }
    public int RiskScore { get; set; }
    public List<ScamReasonDto> Reasons { get; set; } = new();
}

public record ScamReasonDto(string Code, string Detail);

// ---- Commute ----
public class CommutePlaceDto
{
    public string Name { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    /// <summary>The address, area and district in English where the map service knows them.</summary>
    public string? Address { get; set; }
    public string? Area { get; set; }
    public string? District { get; set; }
    /// <summary>"barikoi" or "osm"; both must be named beside their results.</summary>
    public string Source { get; set; } = "osm";
}

public class CommuteRequestDto
{
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public List<Guid> PropertyIds { get; set; } = new();
}

public class CommuteResultDto
{
    public Guid PropertyId { get; set; }
    public double DistanceKm { get; set; }
    public int Minutes { get; set; }
    /// <summary>True when the road service was unavailable and the figure comes from straight-line distance.</summary>
    public bool IsApproximate { get; set; }
}

// ---- Push and privacy ----
public class PushSubscribeDto
{
    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
}

public class DeleteAccountDto
{
    public string Password { get; set; } = string.Empty;
}
