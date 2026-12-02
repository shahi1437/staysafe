using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Discovery;

public class Favorite : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;
}

public class PropertyReview : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid ReviewerId { get; set; }
    public ApplicationUser Reviewer { get; set; } = null!;

    public int Rating { get; set; } // 0..5 stars (SRS FR-7)
    public string Comment { get; set; } = string.Empty;
    public bool IsVerifiedTenant { get; set; } = true;
}

public class Notification : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    // Category: NearbyAlert | Booking | Payment | System
    public string Category { get; set; } = "System";
    public string? TargetUrl { get; set; }
    public bool IsRead { get; set; } = false;
}

public class NotificationPreference : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public bool NearbyAlertsEnabled { get; set; } = true;
    public bool BookingAlertsEnabled { get; set; } = true;
    public bool PaymentAlertsEnabled { get; set; } = true;
    public bool EmailDigestEnabled { get; set; } = false;
}

public class SavedSearch : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string Label { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Area { get; set; }
    public decimal? MaxRent { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double RadiusKm { get; set; } = 10;
}
