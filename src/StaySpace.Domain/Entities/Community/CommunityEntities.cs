using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Community;

public class RoommateProfile : BaseEntity
{
    public Guid UserId { get; set; }
    // Gender: Male | Female. Matches are only ever suggested within the same gender.
    public string Gender { get; set; } = "Male";
    public int SleepSchedule { get; set; } = 2; // 1 early, 2 flexible, 3 late
    public int FoodHabit { get; set; } = 3;     // 1 non-vegetarian, 2 vegetarian, 3 no preference
    public bool Smokes { get; set; }
    public bool AcceptsSmoker { get; set; }
    public int StudyHabit { get; set; } = 2;    // 1 quiet, 2 moderate, 3 lively
    public int Cleanliness { get; set; } = 3;   // 1 relaxed .. 5 very tidy
    public string PreferredArea { get; set; } = string.Empty;
    public decimal? MaxBudget { get; set; }
    public string Bio { get; set; } = string.Empty;
    public bool IsVisible { get; set; } = true;
}

public class RoommateRequest : BaseEntity
{
    public Guid FromUserId { get; set; }
    public Guid ToUserId { get; set; }
    public string Message { get; set; } = string.Empty;
    // Status: Pending | Accepted | Declined
    public string Status { get; set; } = "Pending";
}

public class NeighborhoodQuestion : BaseEntity
{
    public Guid AuthorId { get; set; }
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
}

public class NeighborhoodAnswer : BaseEntity
{
    public Guid QuestionId { get; set; }
    public Guid AuthorId { get; set; }
    public string Body { get; set; } = string.Empty;
}

public class VisitSlot : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid OwnerId { get; set; }
    public DateTime StartsAt { get; set; }
    public int DurationMinutes { get; set; } = 30;
    // Status: Open | Booked | Cancelled
    public string Status { get; set; } = "Open";
    public Guid? BookedByUserId { get; set; }
    public DateTime? BookedAt { get; set; }
}

public class PushSubscriptionRecord : BaseEntity
{
    public Guid UserId { get; set; }
    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
}

/// <summary>Stored answers from the free map services, so the same lookup is never sent twice.</summary>
public class GeoCacheEntry : BaseEntity
{
    public string CacheKey { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}

/// <summary>Perceptual hash of an uploaded listing photo, used to spot the same picture on several listings.</summary>
public class ImageFingerprint : BaseEntity
{
    public string ImageUrl { get; set; } = string.Empty;
    public long Hash { get; set; }
}
