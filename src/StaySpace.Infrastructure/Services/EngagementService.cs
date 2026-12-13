using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Discovery.DTOs;
using StaySpace.Application.Features.Discovery.Services;
using StaySpace.Application.Features.Search.DTOs;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class EngagementService : IEngagementService
{
    private readonly StaySpaceDbContext _context;
    private readonly TokenService _tokenService;
    private readonly IBillingService _billingService;

    public EngagementService(StaySpaceDbContext context, TokenService tokenService)
        : this(context, tokenService, new BillingService(context))
    {
    }

    [ActivatorUtilitiesConstructor]
    public EngagementService(StaySpaceDbContext context, TokenService tokenService, IBillingService billingService)
    {
        _context = context;
        _tokenService = tokenService;
        _billingService = billingService;
    }

    public async Task<List<Guid>> GetFavoriteIdsAsync(Guid userId, CancellationToken ct = default)
    {
        return await _context.Favorites
            .AsNoTracking()
            .Where(f => f.UserId == userId && !f.IsDeleted)
            .Select(f => f.PropertyId)
            .ToListAsync(ct);
    }

    public async Task<List<PropertySearchResultDto>> GetFavoritesAsync(Guid userId, CancellationToken ct = default)
    {
        var favEntries = await _context.Favorites
            .AsNoTracking()
            .Where(f => f.UserId == userId && !f.IsDeleted && !f.Property.IsDeleted)
            .Include(f => f.Property)
                .ThenInclude(p => p.Rooms)
                    .ThenInclude(r => r.Seats)
            .Include(f => f.Property)
                .ThenInclude(p => p.PropertyAmenities)
                    .ThenInclude(pa => pa.Amenity)
            .OrderByDescending(f => f.CreatedAt)
            .ToListAsync(ct);

        var props = favEntries.Select(f => f.Property).ToList();

        var propIds = props.Select(p => p.Id).ToList();
        var now = DateTime.UtcNow;

        var boostedIds = await _context.Advertisements
            .AsNoTracking()
            .Where(a => !a.IsDeleted && propIds.Contains(a.PropertyId) && a.Status == "Active" && a.IsApprovedByAdmin && a.IsBoosted && (!a.BoostExpiresAt.HasValue || a.BoostExpiresAt >= now))
            .Select(a => a.PropertyId)
            .ToListAsync(ct);

        var ratingMap = await _context.PropertyReviews
            .AsNoTracking()
            .Where(r => !r.IsDeleted && propIds.Contains(r.PropertyId))
            .GroupBy(r => r.PropertyId)
            .Select(g => new { PropertyId = g.Key, Avg = g.Average(x => (double)x.Rating), Count = g.Count() })
            .ToDictionaryAsync(x => x.PropertyId, ct);

        return props.Select(p =>
        {
            ratingMap.TryGetValue(p.Id, out var rInfo);
            return new PropertySearchResultDto
            {
                Id = p.Id,
                Title = p.Title,
                Area = p.Area,
                City = p.City,
                Address = p.Address,
                PropertyType = p.PropertyType,
                GenderTarget = p.GenderTarget,
                RentalTarget = p.RentalTarget,
                FlatSizeSqFt = p.FlatSizeSqFt,
                RoomCount = p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count,
                BaseRent = p.BaseRent,
                CoverImageUrl = p.CoverImageUrl,
                IsVerified = p.IsVerified,
                IsBoosted = boostedIds.Contains(p.Id),
                Latitude = p.Latitude,
                Longitude = p.Longitude,
                AverageRating = rInfo != null ? Math.Round(rInfo.Avg, 1) : 0,
                ReviewCount = rInfo?.Count ?? 0,
                AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
                TotalSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(),
                Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList()
            };
        }).ToList();
    }

    public async Task<FavoriteToggleResultDto> ToggleFavoriteAsync(Guid userId, Guid propertyId, CancellationToken ct = default)
    {
        var propExists = await _context.Properties.AnyAsync(p => p.Id == propertyId && !p.IsDeleted, ct);
        if (!propExists)
            throw new NotFoundException("Property not found.");

        var existing = await _context.Favorites
            .FirstOrDefaultAsync(f => f.UserId == userId && f.PropertyId == propertyId, ct);

        bool isFav;
        if (existing == null)
        {
            _context.Favorites.Add(new Favorite { UserId = userId, PropertyId = propertyId });
            isFav = true;
        }
        else if (existing.IsDeleted)
        {
            existing.IsDeleted = false;
            existing.UpdatedAt = DateTime.UtcNow;
            isFav = true;
        }
        else
        {
            existing.IsDeleted = true;
            existing.UpdatedAt = DateTime.UtcNow;
            isFav = false;
        }

        await _context.SaveChangesAsync(ct);
        return new FavoriteToggleResultDto { PropertyId = propertyId, IsFavorited = isFav };
    }

    public async Task<List<SavedSearchDto>> GetSavedSearchesAsync(Guid userId, CancellationToken ct = default)
    {
        return await _context.SavedSearches
            .AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsDeleted)
            .OrderByDescending(s => s.CreatedAt)
            .Select(s => new SavedSearchDto
            {
                Id = s.Id,
                Label = s.Label,
                City = s.City,
                Area = s.Area,
                MaxRent = s.MaxRent,
                Latitude = s.Latitude,
                Longitude = s.Longitude,
                RadiusKm = s.RadiusKm,
                CreatedAt = s.CreatedAt
            })
            .ToListAsync(ct);
    }

    public async Task<SavedSearchDto> CreateSavedSearchAsync(Guid userId, CreateSavedSearchDto dto, CancellationToken ct = default)
    {
        var label = string.IsNullOrWhiteSpace(dto.Label)
            ? $"Alert: {dto.Area ?? dto.City ?? "Nearby"}"
            : dto.Label.Trim();

        var item = new SavedSearch
        {
            UserId = userId,
            Label = label,
            City = dto.City?.Trim(),
            Area = dto.Area?.Trim(),
            MaxRent = dto.MaxRent,
            Latitude = dto.Latitude,
            Longitude = dto.Longitude,
            RadiusKm = Math.Clamp(dto.RadiusKm <= 0 ? 10 : dto.RadiusKm, 1, 100)
        };

        _context.SavedSearches.Add(item);
        await _context.SaveChangesAsync(ct);

        await CheckNearbyAlertsAsync(userId, ct);

        return new SavedSearchDto
        {
            Id = item.Id,
            Label = item.Label,
            City = item.City,
            Area = item.Area,
            MaxRent = item.MaxRent,
            Latitude = item.Latitude,
            Longitude = item.Longitude,
            RadiusKm = item.RadiusKm,
            CreatedAt = item.CreatedAt
        };
    }

    public async Task<bool> DeleteSavedSearchAsync(Guid userId, Guid savedSearchId, CancellationToken ct = default)
    {
        var item = await _context.SavedSearches
            .FirstOrDefaultAsync(s => s.Id == savedSearchId && s.UserId == userId && !s.IsDeleted, ct);
        if (item == null) return false;
        item.IsDeleted = true;
        item.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<int> CheckNearbyAlertsAsync(Guid userId, CancellationToken ct = default)
    {
        var pref = await _context.NotificationPreferences
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && !p.IsDeleted, ct);

        if (pref != null && !pref.NearbyAlertsEnabled)
            return 0;

        var saved = await _context.SavedSearches
            .AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsDeleted)
            .ToListAsync(ct);

        if (saved.Count == 0)
            return 0;

        var activeProps = await _context.Properties
            .AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted)
            .ToListAsync(ct);

        var existingAlerts = await _context.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId && !n.IsDeleted && n.Category == "NearbyAlert")
            .Select(n => n.TargetUrl)
            .ToListAsync(ct);

        var alreadyNotifiedUrls = existingAlerts.Where(x => x != null).ToHashSet();
        var added = 0;

        foreach (var s in saved)
        {
            foreach (var p in activeProps)
            {
                var targetUrl = $"/property/{p.Id}";
                if (alreadyNotifiedUrls.Contains(targetUrl))
                    continue;

                if (s.MaxRent.HasValue && p.BaseRent > s.MaxRent.Value)
                    continue;

                bool cityOk = string.IsNullOrWhiteSpace(s.City) || p.City.Contains(s.City, StringComparison.OrdinalIgnoreCase);
                bool areaOk = string.IsNullOrWhiteSpace(s.Area) || p.Area.Contains(s.Area, StringComparison.OrdinalIgnoreCase);

                bool geoOk = true;
                double? distKm = null;
                if (s.Latitude.HasValue && s.Longitude.HasValue && p.Latitude.HasValue && p.Longitude.HasValue)
                {
                    distKm = HaversineKm(s.Latitude.Value, s.Longitude.Value, p.Latitude.Value, p.Longitude.Value);
                    geoOk = distKm <= s.RadiusKm;
                }

                if (cityOk && areaOk && geoOk)
                {
                    var distNote = distKm.HasValue ? $" (~{distKm.Value:N1} km away)" : "";
                    _context.Notifications.Add(new Notification
                    {
                        UserId = userId,
                        Title = $"Nearby Match: {p.Title}",
                        Message = $"৳{p.BaseRent:N0}/mo in {p.Area}, {p.City}{distNote} matches your saved search '{s.Label}'.",
                        Category = "NearbyAlert",
                        TargetUrl = targetUrl,
                        IsRead = false
                    });
                    alreadyNotifiedUrls.Add(targetUrl);
                    added++;
                    if (added >= 5) break;
                }
            }
            if (added >= 5) break;
        }

        if (added > 0)
            await _context.SaveChangesAsync(ct);

        return added;
    }

    public async Task<List<NotificationDto>> GetNotificationsAsync(Guid userId, CancellationToken ct = default)
    {
        await _billingService.EnsureMonthlyRentCycleAndAlertsAsync(tenantId: userId, ct: ct);

        return await _context.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId && !n.IsDeleted)
            .OrderByDescending(n => n.CreatedAt)
            .Take(50)
            .Select(n => new NotificationDto
            {
                Id = n.Id,
                Title = n.Title,
                Message = n.Message,
                Category = n.Category,
                TargetUrl = n.TargetUrl,
                IsRead = n.IsRead,
                CreatedAt = n.CreatedAt
            })
            .ToListAsync(ct);
    }

    public async Task<bool> MarkNotificationReadAsync(Guid userId, Guid notificationId, CancellationToken ct = default)
    {
        var n = await _context.Notifications.FirstOrDefaultAsync(x => x.Id == notificationId && x.UserId == userId && !x.IsDeleted, ct);
        if (n == null) return false;
        n.IsRead = true;
        n.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<int> MarkAllNotificationsReadAsync(Guid userId, CancellationToken ct = default)
    {
        var unread = await _context.Notifications
            .Where(x => x.UserId == userId && !x.IsRead && !x.IsDeleted)
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        foreach (var n in unread)
        {
            n.IsRead = true;
            n.UpdatedAt = now;
        }
        await _context.SaveChangesAsync(ct);
        return unread.Count;
    }

    public async Task<NotificationPreferenceDto> GetNotificationPreferencesAsync(Guid userId, CancellationToken ct = default)
    {
        var pref = await _context.NotificationPreferences
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && !p.IsDeleted, ct);

        return pref == null
            ? new NotificationPreferenceDto()
            : new NotificationPreferenceDto
            {
                NearbyAlertsEnabled = pref.NearbyAlertsEnabled,
                BookingAlertsEnabled = pref.BookingAlertsEnabled,
                PaymentAlertsEnabled = pref.PaymentAlertsEnabled,
                EmailDigestEnabled = pref.EmailDigestEnabled
            };
    }

    public async Task<NotificationPreferenceDto> UpdateNotificationPreferencesAsync(Guid userId, NotificationPreferenceDto dto, CancellationToken ct = default)
    {
        var pref = await _context.NotificationPreferences.FirstOrDefaultAsync(p => p.UserId == userId && !p.IsDeleted, ct);
        if (pref == null)
        {
            pref = new NotificationPreference
            {
                UserId = userId,
                NearbyAlertsEnabled = dto.NearbyAlertsEnabled,
                BookingAlertsEnabled = dto.BookingAlertsEnabled,
                PaymentAlertsEnabled = dto.PaymentAlertsEnabled,
                EmailDigestEnabled = dto.EmailDigestEnabled
            };
            _context.NotificationPreferences.Add(pref);
        }
        else
        {
            pref.NearbyAlertsEnabled = dto.NearbyAlertsEnabled;
            pref.BookingAlertsEnabled = dto.BookingAlertsEnabled;
            pref.PaymentAlertsEnabled = dto.PaymentAlertsEnabled;
            pref.EmailDigestEnabled = dto.EmailDigestEnabled;
            pref.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(ct);
        return dto;
    }

    public async Task<PropertyReviewsSummaryDto> GetPropertyReviewsAsync(Guid propertyId, Guid? viewerId = null, CancellationToken ct = default)
    {
        var reviews = await _context.PropertyReviews
            .AsNoTracking()
            .Where(r => r.PropertyId == propertyId && !r.IsDeleted)
            .Include(r => r.Reviewer)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(ct);

        bool canReview = false;
        if (viewerId.HasValue)
        {
            canReview = await HasVerifiedTenancyAsync(viewerId.Value, propertyId, ct);
        }

        return new PropertyReviewsSummaryDto
        {
            AverageRating = reviews.Count > 0 ? Math.Round(reviews.Average(r => (double)r.Rating), 1) : 0,
            ReviewCount = reviews.Count,
            CanReview = canReview,
            Reviews = reviews.Select(r => new PropertyReviewDto
            {
                Id = r.Id,
                PropertyId = r.PropertyId,
                ReviewerId = r.ReviewerId,
                ReviewerName = r.Reviewer.FullName,
                Rating = r.Rating,
                Comment = r.Comment,
                IsVerifiedTenant = r.IsVerifiedTenant,
                CreatedAt = r.CreatedAt
            }).ToList()
        };
    }

    public async Task<PropertyReviewDto> SubmitReviewAsync(Guid reviewerId, CreateReviewDto dto, CancellationToken ct = default)
    {
        if (dto.Rating is < 0 or > 5)
            throw new ValidationException("Rating must be between 0 and 5 stars (SRS FR-7).");

        if (string.IsNullOrWhiteSpace(dto.Comment))
            throw new ValidationException("Please write a short review comment.");

        var eligible = await HasVerifiedTenancyAsync(reviewerId, dto.PropertyId, ct);
        if (!eligible)
            throw new ValidationException("Only checked-in or former tenants of this property can submit a verified rating (SRS FR-7).");

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == reviewerId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("User account not found.");

        var review = await _context.PropertyReviews
            .FirstOrDefaultAsync(r => r.PropertyId == dto.PropertyId && r.ReviewerId == reviewerId && !r.IsDeleted, ct);

        if (review == null)
        {
            review = new PropertyReview
            {
                PropertyId = dto.PropertyId,
                ReviewerId = reviewerId,
                Rating = dto.Rating,
                Comment = dto.Comment.Trim(),
                IsVerifiedTenant = true
            };
            _context.PropertyReviews.Add(review);
        }
        else
        {
            review.Rating = dto.Rating;
            review.Comment = dto.Comment.Trim();
            review.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(ct);

        return new PropertyReviewDto
        {
            Id = review.Id,
            PropertyId = review.PropertyId,
            ReviewerId = review.ReviewerId,
            ReviewerName = user.FullName,
            Rating = review.Rating,
            Comment = review.Comment,
            IsVerifiedTenant = review.IsVerifiedTenant,
            CreatedAt = review.CreatedAt
        };
    }

    public async Task<AccountProfileResponseDto> GetMyAccountProfileAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("Account not found.");

        var (token, _) = _tokenService.GenerateToken(user);
        return new AccountProfileResponseDto
        {
            Token = token,
            User = new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Role = user.Role,
                AvatarUrl = user.AvatarUrl
            }
        };
    }

    public async Task<AccountProfileResponseDto> UpdateMyAccountProfileAsync(Guid userId, UpdateAccountProfileDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("Account not found.");

        if (!string.IsNullOrWhiteSpace(dto.FullName))
            user.FullName = dto.FullName.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Phone))
            user.Phone = dto.Phone.Trim();
        if (dto.AvatarUrl != null)
            user.AvatarUrl = string.IsNullOrWhiteSpace(dto.AvatarUrl) ? null : dto.AvatarUrl.Trim();
        user.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = user.Id,
            ActorEmail = user.Email,
            Action = "ACCOUNT_PROFILE_UPDATED",
            TargetType = "User",
            TargetId = user.Id.ToString(),
            Details = $"Updated account profile details for {user.FullName}."
        });

        await _context.SaveChangesAsync(ct);
        var (token, _) = _tokenService.GenerateToken(user);

        return new AccountProfileResponseDto
        {
            Token = token,
            User = new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Role = user.Role,
                AvatarUrl = user.AvatarUrl
            }
        };
    }

    private async Task<bool> HasVerifiedTenancyAsync(Guid userId, Guid propertyId, CancellationToken ct)
    {
        var hasBooking = await _context.Bookings.AnyAsync(b =>
            b.SeekerId == userId &&
            b.PropertyId == propertyId &&
            (b.Status == BookingStatus.CheckedIn || b.Status == BookingStatus.Completed) &&
            !b.IsDeleted, ct);

        if (hasBooking) return true;

        return await _context.TenantOccupancyHistories.AnyAsync(h =>
            h.TenantUserId == userId &&
            h.PropertyId == propertyId &&
            !h.IsDeleted, ct);
    }

    public static double HaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double R = 6371.0;
        var dLat = (lat2 - lat1) * Math.PI / 180.0;
        var dLon = (lon2 - lon1) * Math.PI / 180.0;
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(lat1 * Math.PI / 180.0) * Math.Cos(lat2 * Math.PI / 180.0) *
                Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return R * (2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a)));
    }
}
