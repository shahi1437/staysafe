using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Discovery.DTOs;
using StaySpace.Application.Features.Discovery.Services;
using StaySpace.Application.Features.Search.DTOs;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/engagement")]
[Produces("application/json")]
public class EngagementController : ControllerBase
{
    private readonly IEngagementService _engagementService;

    public EngagementController(IEngagementService engagementService)
    {
        _engagementService = engagementService;
    }

    // ─── FAVORITES / WISHLIST (FR-3) ────────────────────────────────────────────

    [HttpGet("favorites")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Get user's wishlisted properties")]
    public async Task<IActionResult> GetFavorites(CancellationToken ct)
    {
        var list = await _engagementService.GetFavoritesAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<PropertySearchResultDto>>.Success(list));
    }

    [HttpGet("favorites/ids")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Get wishlisted property IDs for quick heart state rendering")]
    public async Task<IActionResult> GetFavoriteIds(CancellationToken ct)
    {
        var ids = await _engagementService.GetFavoriteIdsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<Guid>>.Success(ids));
    }

    [HttpPost("favorites/{propertyId}/toggle")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Toggle a property in user's favorites wishlist")]
    public async Task<IActionResult> ToggleFavorite([FromRoute] Guid propertyId, CancellationToken ct)
    {
        var res = await _engagementService.ToggleFavoriteAsync(User.GetUserId(), propertyId, ct);
        return Ok(ApiResponse<FavoriteToggleResultDto>.Success(res, res.IsFavorited ? "Saved to Favorites." : "Removed from Favorites."));
    }

    // ─── SAVED SEARCHES & NEARBY ALERTS (FR-4) ──────────────────────────────────

    [HttpGet("saved-searches")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    public async Task<IActionResult> GetSavedSearches(CancellationToken ct)
    {
        var list = await _engagementService.GetSavedSearchesAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<SavedSearchDto>>.Success(list));
    }

    [HttpPost("saved-searches")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Save search criteria for nearby property alerts")]
    public async Task<IActionResult> CreateSavedSearch([FromBody] CreateSavedSearchDto dto, CancellationToken ct)
    {
        var created = await _engagementService.CreateSavedSearchAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SavedSearchDto>.Success(created, "Search alert saved!"));
    }

    [HttpDelete("saved-searches/{id}")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    public async Task<IActionResult> DeleteSavedSearch([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _engagementService.DeleteSavedSearchAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Saved search not found."));
        return Ok(ApiResponse<bool>.Success(true, "Saved search removed."));
    }

    [HttpPost("notifications/check-nearby")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Trigger nearby property alert check against saved searches")]
    public async Task<IActionResult> CheckNearbyAlerts(CancellationToken ct)
    {
        var added = await _engagementService.CheckNearbyAlertsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<int>.Success(added, added > 0 ? $"Generated {added} nearby property alert(s)." : "No new matches yet."));
    }

    // ─── NOTIFICATIONS & PREFERENCES ────────────────────────────────────────────

    [HttpGet("notifications")]
    public async Task<IActionResult> GetNotifications(CancellationToken ct)
    {
        var list = await _engagementService.GetNotificationsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<NotificationDto>>.Success(list));
    }

    [HttpPost("notifications/{id}/read")]
    public async Task<IActionResult> MarkRead([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _engagementService.MarkNotificationReadAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Notification not found."));
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPost("notifications/read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken ct)
    {
        var count = await _engagementService.MarkAllNotificationsReadAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<int>.Success(count, $"Marked {count} notifications as read."));
    }

    [HttpGet("notification-preferences")]
    public async Task<IActionResult> GetPreferences(CancellationToken ct)
    {
        var pref = await _engagementService.GetNotificationPreferencesAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<NotificationPreferenceDto>.Success(pref));
    }

    [HttpPut("notification-preferences")]
    public async Task<IActionResult> UpdatePreferences([FromBody] NotificationPreferenceDto dto, CancellationToken ct)
    {
        var pref = await _engagementService.UpdateNotificationPreferencesAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<NotificationPreferenceDto>.Success(pref, "Notification preferences saved."));
    }

    // ─── PROPERTY RATINGS & REVIEWS (FR-7: Verified Tenants 0-5 Stars) ─────────

    [HttpGet("reviews/property/{propertyId}")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "Get property reviews and verified tenant eligibility")]
    public async Task<IActionResult> GetReviews([FromRoute] Guid propertyId, CancellationToken ct)
    {
        Guid? viewerId = User.Identity?.IsAuthenticated == true ? User.GetUserId() : null;
        var summary = await _engagementService.GetPropertyReviewsAsync(propertyId, viewerId, ct);
        return Ok(ApiResponse<PropertyReviewsSummaryDto>.Success(summary));
    }

    [HttpPost("reviews")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Submit or update 0-5 star review (restricted to verified tenants)")]
    public async Task<IActionResult> SubmitReview([FromBody] CreateReviewDto dto, CancellationToken ct)
    {
        var review = await _engagementService.SubmitReviewAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<PropertyReviewDto>.Success(review, "Verified tenant review submitted!"));
    }

    // ─── UNIVERSAL ACCOUNT PROFILE (ALL ROLES) ──────────────────────────────────

    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken ct)
    {
        var res = await _engagementService.GetMyAccountProfileAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<AccountProfileResponseDto>.Success(res));
    }

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateAccountProfileDto dto, CancellationToken ct)
    {
        var res = await _engagementService.UpdateMyAccountProfileAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<AccountProfileResponseDto>.Success(res, "Account profile updated!"));
    }
}
