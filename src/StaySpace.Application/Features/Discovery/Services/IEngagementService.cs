using StaySpace.Application.Features.Discovery.DTOs;
using StaySpace.Application.Features.Search.DTOs;

namespace StaySpace.Application.Features.Discovery.Services;

public interface IEngagementService
{
    // Favorites (FR-3)
    Task<List<PropertySearchResultDto>> GetFavoritesAsync(Guid userId, CancellationToken ct = default);
    Task<List<Guid>> GetFavoriteIdsAsync(Guid userId, CancellationToken ct = default);
    Task<FavoriteToggleResultDto> ToggleFavoriteAsync(Guid userId, Guid propertyId, CancellationToken ct = default);

    // Saved Searches & Nearby Alerts (FR-4)
    Task<List<SavedSearchDto>> GetSavedSearchesAsync(Guid userId, CancellationToken ct = default);
    Task<SavedSearchDto> CreateSavedSearchAsync(Guid userId, CreateSavedSearchDto dto, CancellationToken ct = default);
    Task<bool> DeleteSavedSearchAsync(Guid userId, Guid savedSearchId, CancellationToken ct = default);
    Task<int> CheckNearbyAlertsAsync(Guid userId, CancellationToken ct = default);

    // Notifications & Preferences
    Task<List<NotificationDto>> GetNotificationsAsync(Guid userId, CancellationToken ct = default);
    Task<bool> MarkNotificationReadAsync(Guid userId, Guid notificationId, CancellationToken ct = default);
    Task<int> MarkAllNotificationsReadAsync(Guid userId, CancellationToken ct = default);
    Task<NotificationPreferenceDto> GetNotificationPreferencesAsync(Guid userId, CancellationToken ct = default);
    Task<NotificationPreferenceDto> UpdateNotificationPreferencesAsync(Guid userId, NotificationPreferenceDto dto, CancellationToken ct = default);

    // Property Reviews (FR-7: verified tenant 0-5 stars)
    Task<PropertyReviewsSummaryDto> GetPropertyReviewsAsync(Guid propertyId, Guid? viewerId = null, CancellationToken ct = default);
    Task<PropertyReviewDto> SubmitReviewAsync(Guid reviewerId, CreateReviewDto dto, CancellationToken ct = default);

    // Profile View & Update (all roles)
    Task<AccountProfileResponseDto> GetMyAccountProfileAsync(Guid userId, CancellationToken ct = default);
    Task<AccountProfileResponseDto> UpdateMyAccountProfileAsync(Guid userId, UpdateAccountProfileDto dto, CancellationToken ct = default);
}
