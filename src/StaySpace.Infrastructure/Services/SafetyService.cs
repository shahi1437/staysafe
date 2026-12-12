using System.Globalization;
using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Safety.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Safety;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class SafetyService : ISafetyService
{
    private readonly StaySpaceDbContext _context;
    private readonly IEmailDeliveryService? _emailService;

    public SafetyService(StaySpaceDbContext context)
        : this(context, null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public SafetyService(StaySpaceDbContext context, IEmailDeliveryService? emailService)
    {
        _context = context;
        _emailService = emailService;
    }

    public async Task<SafetyCenterStatusDto> GetMySafetyStatusAsync(Guid userId, CancellationToken ct = default)
    {
        await ProcessOverdueCheckInsAsync(userId, ct);

        var profile = await _context.SafetyProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && !p.IsDeleted, ct);

        var now = DateTime.UtcNow;
        var active = await _context.SafetyCheckIns.AsNoTracking()
            .Where(c => c.UserId == userId && c.Status == "Active" && !c.IsDeleted)
            .OrderByDescending(c => c.StartedAt)
            .FirstOrDefaultAsync(ct);

        var alerts = await _context.SosAlerts.AsNoTracking()
            .Where(a => a.UserId == userId && !a.IsDeleted)
            .OrderByDescending(a => a.CreatedAt)
            .Take(10)
            .ToListAsync(ct);

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct);

        return new SafetyCenterStatusDto
        {
            Profile = profile == null
                ? new SafetyProfileDto()
                : new SafetyProfileDto
                {
                    TrustedContact1Name = profile.TrustedContact1Name,
                    TrustedContact1Phone = profile.TrustedContact1Phone,
                    TrustedContact2Name = profile.TrustedContact2Name,
                    TrustedContact2Phone = profile.TrustedContact2Phone,
                    ShareLocationWithConsent = profile.ShareLocationWithConsent,
                    SoloModeEnabled = profile.SoloModeEnabled,
                    DefaultCheckInMinutes = profile.DefaultCheckInMinutes
                },
            ActiveCheckIn = active == null
                ? null
                : new SafetyCheckInDto
                {
                    Id = active.Id,
                    DestinationLabel = active.DestinationLabel,
                    StartedAt = active.StartedAt,
                    ExpectedCheckInAt = active.ExpectedCheckInAt,
                    ConfirmedOkAt = active.ConfirmedOkAt,
                    Status = active.Status,
                    RemainingSeconds = Math.Max(0, (int)(active.ExpectedCheckInAt - now).TotalSeconds)
                },
            RecentAlerts = alerts.Select(a => MapAlertDto(a, user?.FullName ?? "Resident", user?.Phone ?? string.Empty)).ToList()
        };
    }

    public async Task<SafetyProfileDto> UpsertSafetyProfileAsync(Guid userId, SafetyProfileDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.TrustedContact1Name) || string.IsNullOrWhiteSpace(dto.TrustedContact1Phone))
            throw new ValidationException("Please provide at least one trusted emergency contact name and WhatsApp/phone number.");

        var profile = await _context.SafetyProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId && !p.IsDeleted, ct);

        if (profile == null)
        {
            profile = new SafetyProfile { UserId = userId };
            _context.SafetyProfiles.Add(profile);
        }

        profile.TrustedContact1Name = dto.TrustedContact1Name.Trim();
        profile.TrustedContact1Phone = dto.TrustedContact1Phone.Trim();
        profile.TrustedContact2Name = dto.TrustedContact2Name?.Trim();
        profile.TrustedContact2Phone = dto.TrustedContact2Phone?.Trim();
        profile.ShareLocationWithConsent = dto.ShareLocationWithConsent;
        profile.SoloModeEnabled = dto.SoloModeEnabled;
        profile.DefaultCheckInMinutes = Math.Clamp(dto.DefaultCheckInMinutes, 5, 720);
        profile.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);
        return dto;
    }

    public async Task<SafetyCheckInDto> StartCheckInTimerAsync(Guid userId, StartSafetyCheckInDto dto, CancellationToken ct = default)
    {
        var openTimers = await _context.SafetyCheckIns
            .Where(c => c.UserId == userId && c.Status == "Active" && !c.IsDeleted)
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        foreach (var open in openTimers)
        {
            open.Status = "Cancelled";
            open.UpdatedAt = now;
        }

        var mins = Math.Clamp(dto.DurationMinutes, 1, 720);
        var checkIn = new SafetyCheckIn
        {
            UserId = userId,
            DestinationLabel = string.IsNullOrWhiteSpace(dto.DestinationLabel) ? "Safe Arrival Timer" : dto.DestinationLabel.Trim(),
            StartedAt = now,
            ExpectedCheckInAt = now.AddMinutes(mins),
            Status = "Active",
            ConsentLatitude = dto.LocationConsentGranted ? dto.Latitude : null,
            ConsentLongitude = dto.LocationConsentGranted ? dto.Longitude : null
        };

        _context.SafetyCheckIns.Add(checkIn);
        await _context.SaveChangesAsync(ct);

        return new SafetyCheckInDto
        {
            Id = checkIn.Id,
            DestinationLabel = checkIn.DestinationLabel,
            StartedAt = checkIn.StartedAt,
            ExpectedCheckInAt = checkIn.ExpectedCheckInAt,
            Status = checkIn.Status,
            RemainingSeconds = mins * 60
        };
    }

    public async Task<bool> ConfirmCheckInOkAsync(Guid userId, Guid checkInId, CancellationToken ct = default)
    {
        var item = await _context.SafetyCheckIns
            .FirstOrDefaultAsync(c => c.Id == checkInId && c.UserId == userId && !c.IsDeleted, ct);
        if (item == null) return false;

        item.Status = "SafeConfirmed";
        item.ConfirmedOkAt = DateTime.UtcNow;
        item.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> CancelCheckInAsync(Guid userId, Guid checkInId, CancellationToken ct = default)
    {
        var item = await _context.SafetyCheckIns
            .FirstOrDefaultAsync(c => c.Id == checkInId && c.UserId == userId && !c.IsDeleted, ct);
        if (item == null) return false;

        item.Status = "Cancelled";
        item.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<SosAlertDto> TriggerOneTapSosAsync(Guid userId, TriggerSosDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("User account not found.");

        var profile = await _context.SafetyProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && !p.IsDeleted, ct);

        double? lat = dto.LocationConsentGranted ? dto.Latitude : null;
        double? lng = dto.LocationConsentGranted ? dto.Longitude : null;
        var note = string.IsNullOrWhiteSpace(dto.Note) ? "Urgent One-Tap SOS activated via StaySpace Women & Solo Safety Mode." : dto.Note.Trim();

        var alert = await CreateAlertCoreAsync(user.Id, user.FullName, profile, "OneTapSOS", lat, lng, note, ct);
        return MapAlertDto(alert, user.FullName, user.Phone);
    }

    public async Task<int> ProcessOverdueCheckInsAsync(Guid? scopedUserId = null, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var query = _context.SafetyCheckIns
            .Where(c => c.Status == "Active" && c.ExpectedCheckInAt < now && !c.IsDeleted)
            .AsQueryable();

        if (scopedUserId.HasValue)
            query = query.Where(c => c.UserId == scopedUserId.Value);

        var overdueList = await query.ToListAsync(ct);
        if (overdueList.Count == 0)
            return 0;

        var userIds = overdueList.Select(x => x.UserId).Distinct().ToList();
        var users = await _context.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id) && !u.IsDeleted)
            .ToDictionaryAsync(u => u.Id, ct);
        var profiles = await _context.SafetyProfiles.AsNoTracking()
            .Where(p => userIds.Contains(p.UserId) && !p.IsDeleted)
            .ToDictionaryAsync(p => p.UserId, ct);

        int count = 0;
        foreach (var item in overdueList)
        {
            item.Status = "OverdueAlerted";
            item.UpdatedAt = now;

            users.TryGetValue(item.UserId, out var user);
            profiles.TryGetValue(item.UserId, out var profile);
            var msg = $"Safety check-in timer expired for '{item.DestinationLabel}' without 'I am OK' confirmation.";
            await CreateAlertCoreAsync(
                item.UserId,
                user?.FullName ?? "Resident",
                profile,
                "TimerExpired",
                item.ConsentLatitude,
                item.ConsentLongitude,
                msg,
                ct);
            count++;
        }

        await _context.SaveChangesAsync(ct);
        return count;
    }

    public async Task<List<SosAlertDto>> GetAllAlertsForAdminAsync(CancellationToken ct = default)
    {
        await ProcessOverdueCheckInsAsync(null, ct);

        var alerts = await _context.SosAlerts.AsNoTracking()
            .Where(a => !a.IsDeleted)
            .OrderByDescending(a => a.Status == "Active")
            .ThenByDescending(a => a.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        var userIds = alerts.Select(a => a.UserId).Distinct().ToList();
        var users = await _context.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, ct);

        return alerts.Select(a =>
        {
            users.TryGetValue(a.UserId, out var u);
            return MapAlertDto(a, u?.FullName ?? "Resident", u?.Phone ?? string.Empty);
        }).ToList();
    }

    public async Task<bool> ResolveAlertAsync(Guid adminId, Guid alertId, string? adminNote, CancellationToken ct = default)
    {
        var alert = await _context.SosAlerts.FirstOrDefaultAsync(a => a.Id == alertId && !a.IsDeleted, ct);
        if (alert == null) return false;

        alert.Status = "Resolved";
        alert.ResolvedByAdminId = adminId;
        alert.ResolvedAt = DateTime.UtcNow;
        alert.AdminNote = string.IsNullOrWhiteSpace(adminNote) ? "Verified safe & resolved by SuperAdmin." : adminNote.Trim();
        alert.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminId.ToString(),
            Action = "SOS_ALERT_RESOLVED",
            TargetType = "SosAlert",
            TargetId = alert.Id.ToString(),
            Details = alert.AdminNote
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    private async Task<SosAlert> CreateAlertCoreAsync(
        Guid userId,
        string userName,
        SafetyProfile? profile,
        string triggeredVia,
        double? lat,
        double? lng,
        string message,
        CancellationToken ct)
    {
        var mapLink = lat.HasValue && lng.HasValue
            ? $"https://maps.google.com/?q={lat.Value.ToString("F6", CultureInfo.InvariantCulture)},{lng.Value.ToString("F6", CultureInfo.InvariantCulture)}"
            : "Location shared upon consent: Dhaka, Bangladesh";

        var shareText = $"URGENT SOS from {userName} (StaySpace Safety Mode): {message} Location: {mapLink}";
        var rawPhone = new string((profile?.TrustedContact1Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (rawPhone.StartsWith("01") && rawPhone.Length == 11)
            rawPhone = "88" + rawPhone;

        var waUrl = !string.IsNullOrWhiteSpace(rawPhone)
            ? $"https://wa.me/{rawPhone}?text={Uri.EscapeDataString(shareText)}"
            : $"https://wa.me/?text={Uri.EscapeDataString(shareText)}";
        var tgUrl = $"https://t.me/share/url?url={Uri.EscapeDataString(mapLink)}&text={Uri.EscapeDataString(shareText)}";

        var alert = new SosAlert
        {
            UserId = userId,
            TriggeredVia = triggeredVia,
            Latitude = lat,
            Longitude = lng,
            Message = message,
            WhatsAppShareUrl = waUrl,
            TelegramShareUrl = tgUrl,
            Status = "Active"
        };

        _context.SosAlerts.Add(alert);

        var admins = await _context.Users.AsNoTracking()
            .Where(u => u.Role == UserRole.SuperAdmin && !u.IsDeleted)
            .ToListAsync(ct);

        foreach (var admin in admins)
        {
            _context.Notifications.Add(new Notification
            {
                UserId = admin.Id,
                Title = $"SOS Safety Alert: {userName}",
                Message = $"{triggeredVia}: {message}",
                Category = "System",
                TargetUrl = "/admin/safety",
                IsRead = false
            });

            if (_emailService != null)
            {
                await _emailService.SendNotificationEmailAsync(
                    admin.Email,
                    admin.FullName,
                    $"[URGENT] StaySpace SOS Alert from {userName}",
                    $"<p><strong>{WebUtility.HtmlEncode(userName)}</strong> triggered <strong>{WebUtility.HtmlEncode(triggeredVia)}</strong>.</p><p>{WebUtility.HtmlEncode(message)}</p><p>{WebUtility.HtmlEncode(mapLink)}</p>",
                    ct);
            }
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = userName,
            Action = "SAFETY_SOS_TRIGGERED",
            TargetType = "SosAlert",
            TargetId = alert.Id.ToString(),
            Details = $"{triggeredVia}: {message}"
        });

        await _context.SaveChangesAsync(ct);
        return alert;
    }

    private static SosAlertDto MapAlertDto(SosAlert a, string userName, string userPhone) =>
        new()
        {
            Id = a.Id,
            UserId = a.UserId,
            UserName = userName,
            UserPhone = userPhone,
            TriggeredVia = a.TriggeredVia,
            Latitude = a.Latitude,
            Longitude = a.Longitude,
            Message = a.Message,
            WhatsAppShareUrl = a.WhatsAppShareUrl,
            TelegramShareUrl = a.TelegramShareUrl,
            Status = a.Status,
            CreatedAt = a.CreatedAt,
            ResolvedAt = a.ResolvedAt,
            AdminNote = a.AdminNote
        };
}
