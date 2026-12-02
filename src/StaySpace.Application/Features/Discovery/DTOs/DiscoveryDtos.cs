using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Search.DTOs;
using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Discovery.DTOs;

public class FavoriteToggleResultDto
{
    public Guid PropertyId { get; set; }
    public bool IsFavorited { get; set; }
}

public class PropertyReviewDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public Guid ReviewerId { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
    public bool IsVerifiedTenant { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateReviewDto
{
    public Guid PropertyId { get; set; }
    public int Rating { get; set; } // 0..5
    public string Comment { get; set; } = string.Empty;
}

public class PropertyReviewsSummaryDto
{
    public double AverageRating { get; set; }
    public int ReviewCount { get; set; }
    public bool CanReview { get; set; }
    public List<PropertyReviewDto> Reviews { get; set; } = new();
}

public class SavedSearchDto
{
    public Guid Id { get; set; }
    public string Label { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Area { get; set; }
    public decimal? MaxRent { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double RadiusKm { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateSavedSearchDto
{
    public string Label { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Area { get; set; }
    public decimal? MaxRent { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double RadiusKm { get; set; } = 10;
}

public class NotificationDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Category { get; set; } = "System";
    public string? TargetUrl { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class NotificationPreferenceDto
{
    public bool NearbyAlertsEnabled { get; set; } = true;
    public bool BookingAlertsEnabled { get; set; } = true;
    public bool PaymentAlertsEnabled { get; set; } = true;
    public bool EmailDigestEnabled { get; set; } = false;
}

public class UpdateAccountProfileDto
{
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
}

public class AccountProfileResponseDto
{
    public UserDto User { get; set; } = new();
    public string Token { get; set; } = string.Empty;
}
