using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Marketplace;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class VacateNoticeService : IVacateNoticeService
{
    private readonly StaySpaceDbContext _context;
    private readonly IEmailDeliveryService? _emailService;

    public VacateNoticeService(StaySpaceDbContext context)
        : this(context, null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public VacateNoticeService(StaySpaceDbContext context, IEmailDeliveryService? emailService)
    {
        _context = context;
        _emailService = emailService;
    }

    private sealed record ActiveResidencyInfo(
        Guid PropertyId,
        string PropertyTitle,
        string PropertyArea,
        Guid OwnerId,
        Guid? RoomId,
        Guid? SeatId,
        string? RoomNumber,
        string? SeatLabel,
        decimal MonthlyRent,
        Guid? BookingId,
        Guid? OccupancyHistoryId);

    private static DateTime GetBangladeshDate() => DateTime.UtcNow.AddHours(6).Date;

    public async Task<VacateEligibilityDto> GetTenantVacateStatusAsync(Guid tenantId, CancellationToken ct = default)
    {
        var bdToday = GetBangladeshDate();
        var residency = await ResolveActiveResidencyAsync(tenantId, ct);

        var notices = await _context.VacateNotices
            .AsNoTracking()
            .Where(v => v.TenantId == tenantId && !v.IsDeleted)
            .Include(v => v.Tenant)
            .Include(v => v.Owner)
            .Include(v => v.Property)
            .OrderByDescending(v => v.SubmittedAt)
            .ToListAsync(ct);

        var mapped = notices.Select(n => MapToDto(n, bdToday)).ToList();
        var activeNotice = mapped.FirstOrDefault(n =>
            n.Status is "PendingReview" or "Acknowledged" or "AdListed");

        return new VacateEligibilityDto
        {
            HasActiveTenancy = residency != null,
            HasOpenNotice = activeNotice != null,
            PropertyId = residency?.PropertyId ?? activeNotice?.PropertyId,
            PropertyTitle = residency?.PropertyTitle ?? activeNotice?.PropertyTitle,
            PropertyArea = residency?.PropertyArea ?? activeNotice?.PropertyArea,
            RoomNumber = residency?.RoomNumber ?? activeNotice?.RoomNumber,
            SeatLabel = residency?.SeatLabel ?? activeNotice?.SeatLabel,
            MonthlyRent = residency?.MonthlyRent ?? activeNotice?.MonthlyRent ?? 0m,
            MinimumStandardDate = bdToday.AddDays(30),
            ActiveNotice = activeNotice,
            History = mapped
        };
    }

    public async Task<VacateNoticeDto> SubmitVacateNoticeAsync(Guid tenantId, CreateVacateNoticeDto dto, CancellationToken ct = default)
    {
        var residency = await ResolveActiveResidencyAsync(tenantId, ct);
        if (residency == null)
        {
            throw new ValidationException("Only active tenants with an occupied room/seat or checked-in residency can submit a leave form.");
        }

        bool hasOpen = await _context.VacateNotices.AnyAsync(
            v => v.TenantId == tenantId &&
                 !v.IsDeleted &&
                 (v.Status == "PendingReview" || v.Status == "Acknowledged" || v.Status == "AdListed"), ct);

        if (hasOpen)
        {
            throw new ValidationException("You already have an active move-out notice in progress.");
        }

        var bdToday = GetBangladeshDate();
        var targetDate = dto.RequestedMoveOutDate.Date;
        if (targetDate <= bdToday)
        {
            throw new ValidationException("Requested move-out date must be in the future.");
        }

        var leadDays = (targetDate - bdToday).Days;
        if (leadDays < 30 && !dto.IsEarlyLeaveException)
        {
            throw new ValidationException(
                $"Standard 1-month prior notice requires moving out on or after {bdToday.AddDays(30):dd MMM yyyy} (30+ days ahead), or select Emergency Early Leave with a clear reason.");
        }

        if (dto.IsEarlyLeaveException && (string.IsNullOrWhiteSpace(dto.Comments) || dto.Comments.Trim().Length < 10))
        {
            throw new ValidationException("Please provide at least 10 characters explaining your emergency early leave request.");
        }

        var tenant = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == tenantId && !u.IsDeleted, ct)
                     ?? throw new NotFoundException("Tenant account not found.");

        var reason = string.IsNullOrWhiteSpace(dto.Reason) ? "Relocation" : dto.Reason.Trim();
        if (reason.Length > 50) reason = reason[..50];

        var notice = new VacateNotice
        {
            TenantId = tenantId,
            PropertyId = residency.PropertyId,
            OwnerId = residency.OwnerId,
            RoomId = residency.RoomId,
            SeatId = residency.SeatId,
            RoomNumber = residency.RoomNumber,
            SeatLabel = residency.SeatLabel,
            MonthlyRent = residency.MonthlyRent,
            BookingId = residency.BookingId,
            OccupancyHistoryId = residency.OccupancyHistoryId,
            RequestedMoveOutDate = DateTime.SpecifyKind(targetDate, DateTimeKind.Utc),
            SubmittedAt = DateTime.UtcNow,
            Reason = reason,
            Comments = dto.Comments?.Trim(),
            ForwardingPhone = string.IsNullOrWhiteSpace(dto.ForwardingPhone) ? tenant.Phone : dto.ForwardingPhone.Trim(),
            IsEarlyLeaveException = dto.IsEarlyLeaveException || leadDays < 30,
            Status = "PendingReview"
        };

        _context.VacateNotices.Add(notice);

        var unitLabel = string.Join(" / ", new[] { residency.RoomNumber != null ? $"Room {residency.RoomNumber}" : null, residency.SeatLabel }
            .Where(s => !string.IsNullOrWhiteSpace(s)));
        if (string.IsNullOrWhiteSpace(unitLabel)) unitLabel = "Assigned Unit";

        _context.Notifications.Add(new Notification
        {
            UserId = residency.OwnerId,
            Title = "Move-Out Notice Received (1-Month Leave Form)",
            Message = $"{tenant.FullName} plans to leave {residency.PropertyTitle} ({unitLabel}) on {targetDate:dd MMM yyyy}. Reason: {reason}.",
            Category = "Booking",
            TargetUrl = "/portal/owner/tenants",
            IsRead = false
        });

        var adminIds = await _context.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.SuperAdmin && !u.IsDeleted)
            .Select(u => u.Id)
            .ToListAsync(ct);

        foreach (var adminId in adminIds)
        {
            _context.Notifications.Add(new Notification
            {
                UserId = adminId,
                Title = "Upcoming Vacancy — Ready to Publish Ad",
                Message = $"{tenant.FullName} submitted a leave form for {residency.PropertyTitle} ({unitLabel}), vacating {targetDate:dd MMM yyyy}. Open Vacate & Re-List to publish site ad.",
                Category = "System",
                TargetUrl = "/admin/vacate-notices",
                IsRead = false
            });
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = tenantId,
            ActorEmail = tenant.Email,
            Action = "TENANT_VACATE_NOTICE_SUBMITTED",
            TargetType = "VacateNotice",
            TargetId = notice.Id.ToString(),
            Details = $"Submitted vacate notice for '{residency.PropertyTitle}' ({unitLabel}) move-out {targetDate:yyyy-MM-dd}."
        });

        await _context.SaveChangesAsync(ct);

        if (_emailService != null)
        {
            var ownerUser = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == residency.OwnerId && !u.IsDeleted, ct);
            if (ownerUser != null)
            {
                await _emailService.SendNotificationEmailAsync(
                    ownerUser.Email,
                    ownerUser.FullName,
                    $"StaySpace Move-Out Notice: {residency.PropertyTitle}",
                    $"<p>{WebUtility.HtmlEncode(tenant.FullName)} submitted a leave form for <strong>{WebUtility.HtmlEncode(residency.PropertyTitle)} ({WebUtility.HtmlEncode(unitLabel)})</strong> with move-out date <strong>{targetDate:dd MMM yyyy}</strong>.</p>",
                    ct);
            }
        }

        var saved = await LoadSingleAsync(notice.Id, ct);
        return MapToDto(saved!, bdToday);
    }

    public async Task<bool> WithdrawVacateNoticeAsync(Guid tenantId, Guid noticeId, CancellationToken ct = default)
    {
        var notice = await _context.VacateNotices
            .Include(v => v.Property)
            .FirstOrDefaultAsync(v => v.Id == noticeId && v.TenantId == tenantId && !v.IsDeleted, ct);

        if (notice == null) return false;

        if (notice.Status is "AdListed" or "Completed")
            throw new ValidationException("Cannot withdraw this leave notice after the vacancy ad has been published or check-out completed.");

        if (notice.Status == "Withdrawn")
            return true;

        notice.Status = "Withdrawn";
        notice.UpdatedAt = DateTime.UtcNow;

        _context.Notifications.Add(new Notification
        {
            UserId = notice.OwnerId,
            Title = "Move-Out Notice Withdrawn",
            Message = $"Tenant withdrew their move-out notice for {notice.Property.Title}.",
            Category = "Booking",
            TargetUrl = "/portal/owner/tenants",
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<VacateNoticeDto>> GetOwnerVacateNoticesAsync(Guid ownerId, CancellationToken ct = default)
    {
        var bdToday = GetBangladeshDate();
        var list = await _context.VacateNotices
            .AsNoTracking()
            .Where(v => v.OwnerId == ownerId && !v.IsDeleted)
            .Include(v => v.Tenant)
            .Include(v => v.Owner)
            .Include(v => v.Property)
            .OrderByDescending(v => v.SubmittedAt)
            .ToListAsync(ct);

        return list.Select(n => MapToDto(n, bdToday)).ToList();
    }

    public async Task<VacateNoticeDto> AcknowledgeByOwnerAsync(Guid ownerId, Guid noticeId, AcknowledgeVacateNoticeDto dto, CancellationToken ct = default)
    {
        var notice = await _context.VacateNotices
            .Include(v => v.Tenant)
            .Include(v => v.Owner)
            .Include(v => v.Property)
            .FirstOrDefaultAsync(v => v.Id == noticeId && v.OwnerId == ownerId && !v.IsDeleted, ct);

        if (notice == null)
            throw new NotFoundException("Leave notice not found for your properties.");

        if (notice.Status == "Withdrawn" || notice.Status == "Completed")
            throw new ValidationException($"Cannot acknowledge a notice in '{notice.Status}' status.");

        notice.OwnerAcknowledgedAt = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(dto.OwnerNote))
            notice.OwnerNote = dto.OwnerNote.Trim();
        if (notice.Status == "PendingReview")
            notice.Status = "Acknowledged";
        notice.UpdatedAt = DateTime.UtcNow;

        _context.Notifications.Add(new Notification
        {
            UserId = notice.TenantId,
            Title = "Leave Notice Acknowledged by Landlord",
            Message = $"Your landlord acknowledged your move-out notice ({notice.RequestedMoveOutDate:dd MMM yyyy}) for {notice.Property.Title}.",
            Category = "Booking",
            TargetUrl = "/portal/tenant/leave-notice",
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);
        return MapToDto(notice, GetBangladeshDate());
    }

    public async Task<List<VacateNoticeDto>> GetAllForAdminAsync(string? status = null, CancellationToken ct = default)
    {
        var bdToday = GetBangladeshDate();
        var query = _context.VacateNotices
            .AsNoTracking()
            .Where(v => !v.IsDeleted)
            .Include(v => v.Tenant)
            .Include(v => v.Owner)
            .Include(v => v.Property)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(v => v.Status == status);
        }

        var list = await query
            .OrderBy(v => v.Status == "Completed" || v.Status == "Withdrawn" ? 1 : 0)
            .ThenBy(v => v.RequestedMoveOutDate)
            .ToListAsync(ct);

        return list.Select(n => MapToDto(n, bdToday)).ToList();
    }

    public async Task<VacateNoticeDto> PublishVacateAdByAdminAsync(
        Guid adminId,
        string? adminEmail,
        Guid noticeId,
        PublishVacateAdDto dto,
        CancellationToken ct = default)
    {
        var notice = await _context.VacateNotices
            .Include(v => v.Tenant)
            .Include(v => v.Owner)
            .Include(v => v.Property)
            .FirstOrDefaultAsync(v => v.Id == noticeId && !v.IsDeleted, ct);

        if (notice == null)
            throw new NotFoundException("Vacate notice not found.");

        if (notice.Status is "Withdrawn" or "Completed")
            throw new ValidationException($"Cannot publish a vacancy ad for a '{notice.Status}' notice.");

        if (notice.LinkedAdvertisementId.HasValue)
        {
            var existingAd = await _context.Advertisements.FirstOrDefaultAsync(a => a.Id == notice.LinkedAdvertisementId.Value && !a.IsDeleted, ct);
            if (existingAd != null && existingAd.Status == "Active")
                return MapToDto(notice, GetBangladeshDate());
        }

        var property = notice.Property;
        var unitDetails = string.Join(" / ", new[] { notice.RoomNumber != null ? $"Room {notice.RoomNumber}" : null, notice.SeatLabel }
            .Where(s => !string.IsNullOrWhiteSpace(s)));
        var moveOutText = notice.RequestedMoveOutDate.ToString("dd MMM yyyy");

        var defaultTitle = string.IsNullOrWhiteSpace(unitDetails)
            ? $"Available from {moveOutText}: {property.Title}"
            : $"Available from {moveOutText}: {property.Title} ({unitDetails})";
        var title = string.IsNullOrWhiteSpace(dto.Title) ? defaultTitle : dto.Title.Trim();
        if (title.Length > 200) title = title[..200];

        var defaultDesc = $"[Upcoming Vacancy — Available from {moveOutText}] {(!string.IsNullOrWhiteSpace(unitDetails) ? $"Unit: {unitDetails}. " : string.Empty)}{property.Description}";
        var desc = string.IsNullOrWhiteSpace(dto.Description) ? defaultDesc : dto.Description.Trim();

        var rent = dto.MonthlyRent.HasValue && dto.MonthlyRent.Value > 0
            ? dto.MonthlyRent.Value
            : (notice.MonthlyRent > 0 ? notice.MonthlyRent : property.BaseRent);

        var duration = Math.Clamp(dto.DurationDays, 7, 180);
        var now = DateTime.UtcNow;

        var ad = new Advertisement
        {
            PropertyId = property.Id,
            OwnerId = notice.OwnerId,
            Title = title,
            Description = desc,
            MonthlyRent = rent,
            GasBill = dto.GasBill ?? property.GasBill,
            WaterBill = dto.WaterBill ?? property.WaterBill,
            SecurityDeposit = dto.SecurityDeposit ?? rent,
            TermsAndConditions = string.IsNullOrWhiteSpace(dto.TermsAndConditions)
                ? property.TermsAndConditions
                : dto.TermsAndConditions.Trim(),
            DurationDays = duration,
            PackageFee = 0m,
            StartDate = now,
            EndDate = now.AddDays(duration),
            Status = "Active",
            IsApprovedByAdmin = true
        };

        _context.Advertisements.Add(ad);

        notice.LinkedAdvertisementId = ad.Id;
        notice.AdPublishedAt = now;
        notice.ReviewedByAdminId = adminId;
        if (!string.IsNullOrWhiteSpace(dto.AdminNote))
            notice.AdminNote = dto.AdminNote.Trim();
        notice.Status = "AdListed";
        notice.UpdatedAt = now;

        _context.Notifications.Add(new Notification
        {
            UserId = notice.OwnerId,
            Title = "Upcoming Vacancy Ad Published by Admin",
            Message = $"Admin listed \"{title}\" live on StaySpace following {notice.Tenant.FullName}'s move-out notice ({moveOutText}).",
            Category = "System",
            TargetUrl = "/portal/owner/ads",
            IsRead = false
        });

        _context.Notifications.Add(new Notification
        {
            UserId = notice.TenantId,
            Title = "Re-Listing Published for Your Unit",
            Message = $"Your upcoming vacancy at {property.Title} ({moveOutText}) is now listed for incoming seekers.",
            Category = "Booking",
            TargetUrl = "/portal/tenant/leave-notice",
            IsRead = false
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? adminId.ToString(),
            Action = "VACATE_NOTICE_AD_PUBLISHED",
            TargetType = "Advertisement",
            TargetId = ad.Id.ToString(),
            Details = $"Published free admin re-listing ad '{title}' from VacateNotice #{notice.Id}."
        });

        await _context.SaveChangesAsync(ct);
        return MapToDto(notice, GetBangladeshDate());
    }

    public async Task<bool> MarkCompletedAsync(Guid actorId, Guid noticeId, CancellationToken ct = default)
    {
        var notice = await _context.VacateNotices
            .Include(v => v.Property)
            .FirstOrDefaultAsync(v => v.Id == noticeId && !v.IsDeleted, ct);

        if (notice == null) return false;

        var actor = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == actorId && !u.IsDeleted, ct);
        if (actor == null || (actor.Role != UserRole.SuperAdmin && notice.OwnerId != actorId))
            throw new UnauthorizedAccessException("Only the property owner or SuperAdmin can finalize move-out completion.");

        if (notice.Status == "Completed")
            return true;

        notice.Status = "Completed";
        notice.CompletedAt = DateTime.UtcNow;
        notice.UpdatedAt = DateTime.UtcNow;

        if (notice.SeatId.HasValue)
        {
            var seat = await _context.Seats.FirstOrDefaultAsync(s => s.Id == notice.SeatId.Value, ct);
            if (seat != null && seat.Status == SeatStatus.Occupied && seat.CurrentTenantId == notice.TenantId)
            {
                seat.Status = SeatStatus.Available;
                seat.CurrentTenantId = null;
                seat.UpdatedAt = DateTime.UtcNow;
            }
        }

        if (notice.OccupancyHistoryId.HasValue)
        {
            var hist = await _context.TenantOccupancyHistories.FirstOrDefaultAsync(h => h.Id == notice.OccupancyHistoryId.Value && h.Status == "Active", ct);
            if (hist != null)
            {
                hist.Status = "CheckedOut";
                hist.MoveOutDate = DateTime.UtcNow;
                hist.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _context.SaveChangesAsync(ct);
        return true;
    }

    private async Task<ActiveResidencyInfo?> ResolveActiveResidencyAsync(Guid tenantId, CancellationToken ct)
    {
        var seat = await _context.Seats
            .AsNoTracking()
            .Where(s => s.Status == SeatStatus.Occupied && s.CurrentTenantId == tenantId && !s.IsDeleted)
            .Include(s => s.Room).ThenInclude(r => r.Property)
            .FirstOrDefaultAsync(ct);

        if (seat != null)
        {
            var rent = seat.SeatRent > 0 ? seat.SeatRent : seat.Room.Property.BaseRent;
            return new ActiveResidencyInfo(
                seat.Room.PropertyId,
                seat.Room.Property.Title,
                seat.Room.Property.Area,
                seat.Room.Property.OwnerId,
                seat.RoomId,
                seat.Id,
                seat.Room.RoomNumber,
                seat.SeatLabel,
                rent,
                null,
                null);
        }

        var booking = await _context.Bookings
            .AsNoTracking()
            .Where(b => b.SeekerId == tenantId && b.Status == BookingStatus.CheckedIn && !b.IsDeleted)
            .Include(b => b.Property)
            .Include(b => b.Room)
            .Include(b => b.Seat)
            .OrderByDescending(b => b.MoveInDate)
            .FirstOrDefaultAsync(ct);

        if (booking != null)
        {
            return new ActiveResidencyInfo(
                booking.PropertyId,
                booking.Property.Title,
                booking.Property.Area,
                booking.Property.OwnerId,
                booking.RoomId,
                booking.SeatId,
                booking.Room?.RoomNumber,
                booking.Seat?.SeatLabel,
                booking.MonthlyRent > 0 ? booking.MonthlyRent : booking.Property.BaseRent,
                booking.Id,
                null);
        }

        var history = await _context.TenantOccupancyHistories
            .AsNoTracking()
            .Where(h => h.TenantUserId == tenantId && h.Status == "Active" && !h.IsDeleted)
            .Include(h => h.Property)
            .OrderByDescending(h => h.MoveInDate)
            .FirstOrDefaultAsync(ct);

        if (history != null)
        {
            return new ActiveResidencyInfo(
                history.PropertyId,
                history.Property.Title,
                history.Property.Area,
                history.Property.OwnerId,
                history.RoomId,
                history.SeatId,
                history.RoomNumber,
                history.SeatLabel,
                history.MonthlyRent > 0 ? history.MonthlyRent : history.Property.BaseRent,
                null,
                history.Id);
        }

        return null;
    }

    private async Task<VacateNotice?> LoadSingleAsync(Guid id, CancellationToken ct) =>
        await _context.VacateNotices
            .AsNoTracking()
            .Include(v => v.Tenant)
            .Include(v => v.Owner)
            .Include(v => v.Property)
            .FirstOrDefaultAsync(v => v.Id == id && !v.IsDeleted, ct);

    private static VacateNoticeDto MapToDto(VacateNotice v, DateTime bdToday)
    {
        var daysUntil = (v.RequestedMoveOutDate.Date - bdToday).Days;
        return new VacateNoticeDto
        {
            Id = v.Id,
            TenantId = v.TenantId,
            TenantName = v.Tenant?.FullName ?? "Tenant",
            TenantPhone = v.Tenant?.Phone ?? string.Empty,
            PropertyId = v.PropertyId,
            PropertyTitle = v.Property?.Title ?? "Property",
            PropertyArea = v.Property?.Area ?? string.Empty,
            PropertyCity = v.Property?.City ?? string.Empty,
            OwnerId = v.OwnerId,
            OwnerName = v.Owner?.FullName ?? "Owner",
            OwnerPhone = v.Owner?.Phone ?? string.Empty,
            RoomId = v.RoomId,
            SeatId = v.SeatId,
            RoomNumber = v.RoomNumber,
            SeatLabel = v.SeatLabel,
            MonthlyRent = v.MonthlyRent,
            RequestedMoveOutDate = v.RequestedMoveOutDate,
            SubmittedAt = v.SubmittedAt,
            DaysUntilMoveOut = daysUntil,
            IsOneMonthCompliant = !v.IsEarlyLeaveException && (v.RequestedMoveOutDate.Date - v.SubmittedAt.AddHours(6).Date).Days >= 30,
            IsEarlyLeaveException = v.IsEarlyLeaveException,
            Reason = v.Reason,
            Comments = v.Comments,
            ForwardingPhone = v.ForwardingPhone,
            Status = v.Status,
            OwnerAcknowledgedAt = v.OwnerAcknowledgedAt,
            OwnerNote = v.OwnerNote,
            AdminNote = v.AdminNote,
            LinkedAdvertisementId = v.LinkedAdvertisementId,
            AdPublishedAt = v.AdPublishedAt,
            CompletedAt = v.CompletedAt
        };
    }
}
