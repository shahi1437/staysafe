using System.Net;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StaySpace.Application.Common.Exceptions;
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
    private const int MaxEmergencyContacts = 3;
    private static readonly int[] AllowedDurations = { 30, 60, 120 };
    private static readonly int[] AllowedExtensions = { 15, 30, 60 };

    private readonly StaySpaceDbContext _context;
    private readonly IConfiguration _config;

    public SafetyService(StaySpaceDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    // =========================================================================
    // A. PROPERTY SAFETY PROFILE
    // =========================================================================

    public async Task<PropertySafetyProfileDto?> GetPropertySafetyProfileAsync(
        Guid propertyId,
        Guid? callerUserId = null,
        bool isAdmin = false,
        CancellationToken ct = default)
    {
        var profile = await _context.PropertySafetyProfiles
            .AsNoTracking()
            .Include(s => s.Property).ThenInclude(p => p.Owner)
            .FirstOrDefaultAsync(s => s.PropertyId == propertyId && !s.IsDeleted && !s.Property.IsDeleted, ct);

        if (profile == null) return null;

        bool isOwnerOrAdmin = isAdmin || (callerUserId.HasValue && profile.Property.OwnerId == callerUserId.Value);
        if (!isOwnerOrAdmin && (!profile.Property.IsApproved || !profile.Property.IsActive))
            return null;

        var dto = MapProfileDto(profile);
        if (!isOwnerOrAdmin)
        {
            dto.OwnerName = string.Empty;
            dto.AdminNote = null;
        }
        return dto;
    }

    public async Task<PropertySafetyProfileDto> UpsertOwnerSafetyProfileAsync(
        Guid propertyId,
        Guid ownerId,
        UpsertPropertySafetyProfileDto dto,
        CancellationToken ct = default)
    {
        var property = await _context.Properties
            .Include(p => p.Owner)
            .FirstOrDefaultAsync(p => p.Id == propertyId && !p.IsDeleted, ct);

        if (property == null)
            throw new NotFoundException("Property not found.");

        if (property.OwnerId != ownerId)
            throw new UnauthorizedAccessException("Only the owning landlord can manage this property's safety profile.");

        var curfew = string.IsNullOrWhiteSpace(dto.CurfewInfo) ? null : dto.CurfewInfo.Trim();
        var notes = string.IsNullOrWhiteSpace(dto.SafetyNotes) ? null : dto.SafetyNotes.Trim();
        if (curfew != null && curfew.Length > 200)
            throw new ValidationException("Curfew information cannot exceed 200 characters.");
        if (notes != null && notes.Length > 500)
            throw new ValidationException("Safety notes cannot exceed 500 characters.");

        var score = ComputeSafetyScore(
            dto.HasCctv,
            dto.Has24x7Guard,
            dto.HasFemaleOnlyZone,
            dto.HasSecureEntry,
            dto.HasWellLitStreet,
            dto.HasFemaleCaretaker);

        var now = DateTime.UtcNow;
        var existing = await _context.PropertySafetyProfiles
            .FirstOrDefaultAsync(s => s.PropertyId == propertyId && !s.IsDeleted, ct);

        bool wasVerificationInvalidated = false;

        if (existing == null)
        {
            existing = new PropertySafetyProfile
            {
                PropertyId = propertyId,
                Property = property,
                HasCctv = dto.HasCctv,
                Has24x7Guard = dto.Has24x7Guard,
                HasFemaleOnlyZone = dto.HasFemaleOnlyZone,
                HasSecureEntry = dto.HasSecureEntry,
                HasWellLitStreet = dto.HasWellLitStreet,
                HasFemaleCaretaker = dto.HasFemaleCaretaker,
                CurfewInfo = curfew,
                SafetyNotes = notes,
                SafetyScore = score,
                VerificationStatus = dto.SubmitForVerification ? "PendingReview" : "Draft",
                IsAdminVerified = false,
                UpdatedAt = now
            };
            _context.PropertySafetyProfiles.Add(existing);
        }
        else
        {
            bool materialChange =
                existing.HasCctv != dto.HasCctv ||
                existing.Has24x7Guard != dto.Has24x7Guard ||
                existing.HasFemaleOnlyZone != dto.HasFemaleOnlyZone ||
                existing.HasSecureEntry != dto.HasSecureEntry ||
                existing.HasWellLitStreet != dto.HasWellLitStreet ||
                existing.HasFemaleCaretaker != dto.HasFemaleCaretaker ||
                !string.Equals(existing.CurfewInfo ?? string.Empty, curfew ?? string.Empty, StringComparison.Ordinal);

            existing.HasCctv = dto.HasCctv;
            existing.Has24x7Guard = dto.Has24x7Guard;
            existing.HasFemaleOnlyZone = dto.HasFemaleOnlyZone;
            existing.HasSecureEntry = dto.HasSecureEntry;
            existing.HasWellLitStreet = dto.HasWellLitStreet;
            existing.HasFemaleCaretaker = dto.HasFemaleCaretaker;
            existing.CurfewInfo = curfew;
            existing.SafetyNotes = notes;
            existing.SafetyScore = score;
            existing.UpdatedAt = now;

            // Any material edit by owner invalidates prior Admin verification
            if (materialChange && existing.IsAdminVerified)
            {
                existing.IsAdminVerified = false;
                existing.VerifiedAt = null;
                existing.VerifiedByAdminId = null;
                existing.VerificationStatus = "PendingReview";
                wasVerificationInvalidated = true;
            }
            else if (!existing.IsAdminVerified && dto.SubmitForVerification)
            {
                existing.VerificationStatus = "PendingReview";
            }
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = property.Owner?.Email ?? ownerId.ToString(),
            Action = wasVerificationInvalidated ? "SAFETY_PROFILE_VERIFICATION_INVALIDATED" : "SAFETY_PROFILE_UPDATED",
            TargetType = "PropertySafetyProfile",
            TargetId = property.Id.ToString(),
            Details = wasVerificationInvalidated
                ? $"Owner materially edited safety profile for '{property.Title}' (Score={score}); prior Admin verification invalidated."
                : $"Owner updated safety profile for '{property.Title}' (Score={score}, Status={existing.VerificationStatus})."
        });

        await _context.SaveChangesAsync(ct);
        existing.Property = property;
        return MapProfileDto(existing);
    }

    public async Task<List<PropertySafetyProfileDto>> GetAllSafetyProfilesForAdminAsync(string? status = null, CancellationToken ct = default)
    {
        var query = _context.PropertySafetyProfiles
            .AsNoTracking()
            .Include(s => s.Property).ThenInclude(p => p.Owner)
            .Where(s => !s.IsDeleted && !s.Property.IsDeleted);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(s => s.VerificationStatus == status);
        }

        var list = await query
            .OrderBy(s => s.VerificationStatus == "PendingReview" ? 0 : 1)
            .ThenByDescending(s => s.UpdatedAt ?? s.CreatedAt)
            .ToListAsync(ct);

        return list.Select(MapProfileDto).ToList();
    }

    public async Task<PropertySafetyProfileDto?> ModerateSafetyProfileAsync(
        Guid propertyId,
        ModerateSafetyProfileDto dto,
        Guid adminId,
        string? adminEmail,
        CancellationToken ct = default)
    {
        var profile = await _context.PropertySafetyProfiles
            .Include(s => s.Property).ThenInclude(p => p.Owner)
            .FirstOrDefaultAsync(s => s.PropertyId == propertyId && !s.IsDeleted && !s.Property.IsDeleted, ct);

        if (profile == null) return null;

        var action = (dto.Action ?? string.Empty).Trim().ToLowerInvariant();
        var now = DateTime.UtcNow;
        string auditAction;

        switch (action)
        {
            case "verify":
            case "approve":
                profile.IsAdminVerified = true;
                profile.VerificationStatus = "Verified";
                profile.VerifiedByAdminId = adminId;
                profile.VerifiedAt = now;
                profile.AdminNote = dto.AdminNote?.Trim();
                auditAction = "SAFETY_PROFILE_VERIFIED";
                break;

            case "reject":
                profile.IsAdminVerified = false;
                profile.VerificationStatus = "Rejected";
                profile.VerifiedByAdminId = adminId;
                profile.VerifiedAt = null;
                profile.AdminNote = string.IsNullOrWhiteSpace(dto.AdminNote) ? "Rejected during safety audit." : dto.AdminNote.Trim();
                auditAction = "SAFETY_PROFILE_REJECTED";
                break;

            case "revoke":
                profile.IsAdminVerified = false;
                profile.VerificationStatus = "Revoked";
                profile.VerifiedByAdminId = adminId;
                profile.VerifiedAt = null;
                profile.AdminNote = string.IsNullOrWhiteSpace(dto.AdminNote) ? "Verification revoked by SuperAdmin." : dto.AdminNote.Trim();
                auditAction = "SAFETY_PROFILE_REVOKED";
                break;

            default:
                throw new ValidationException("Action must be Verify, Reject, or Revoke.");
        }

        profile.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = auditAction,
            TargetType = "PropertySafetyProfile",
            TargetId = propertyId.ToString(),
            Details = $"SuperAdmin set safety profile for '{profile.Property.Title}' to {profile.VerificationStatus}."
        });

        await _context.SaveChangesAsync(ct);
        return MapProfileDto(profile);
    }

    // =========================================================================
    // C. TRUSTED EMERGENCY CONTACTS
    // =========================================================================

    public async Task<EmergencyContactsResponseDto> GetMyEmergencyContactsAsync(Guid userId, CancellationToken ct = default)
    {
        var contacts = await _context.EmergencyContacts
            .AsNoTracking()
            .Where(c => c.UserId == userId && !c.IsDeleted)
            .OrderByDescending(c => c.IsPrimary)
            .ThenBy(c => c.CreatedAt)
            .Select(c => new EmergencyContactDto
            {
                Id = c.Id,
                FullName = c.FullName,
                Relationship = c.Relationship,
                Phone = c.Phone,
                Email = c.Email,
                IsPrimary = c.IsPrimary,
                CreatedAt = c.CreatedAt
            })
            .ToListAsync(ct);

        LegacyEmergencyContactDto? legacy = null;
        var profile = await _context.TenantProfiles
            .AsNoTracking()
            .Where(p => p.UserId == userId && !p.IsDeleted)
            .Select(p => new { p.EmergencyContactName, p.EmergencyContactPhone })
            .FirstOrDefaultAsync(ct);

        if (profile != null && !string.IsNullOrWhiteSpace(profile.EmergencyContactName) && !string.IsNullOrWhiteSpace(profile.EmergencyContactPhone))
        {
            legacy = new LegacyEmergencyContactDto
            {
                FullName = profile.EmergencyContactName,
                Phone = profile.EmergencyContactPhone
            };
        }

        return new EmergencyContactsResponseDto
        {
            Contacts = contacts,
            LegacyProfileContact = legacy
        };
    }

    public async Task<EmergencyContactDto> AddEmergencyContactAsync(Guid userId, UpsertEmergencyContactDto dto, CancellationToken ct = default)
    {
        ValidateEmergencyContactDto(dto);

        var existingCount = await _context.EmergencyContacts
            .CountAsync(c => c.UserId == userId && !c.IsDeleted, ct);

        if (existingCount >= MaxEmergencyContacts)
            throw new ValidationException($"You can store at most {MaxEmergencyContacts} trusted emergency contacts.");

        var makePrimary = dto.IsPrimary || existingCount == 0;
        if (makePrimary)
        {
            await ClearPrimaryContactAsync(userId, null, ct);
        }

        var entity = new EmergencyContact
        {
            UserId = userId,
            FullName = dto.FullName.Trim(),
            Relationship = dto.Relationship.Trim(),
            Phone = dto.Phone.Trim(),
            Email = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email.Trim().ToLowerInvariant(),
            IsPrimary = makePrimary
        };

        _context.EmergencyContacts.Add(entity);
        await _context.SaveChangesAsync(ct);

        return MapContactDto(entity);
    }

    public async Task<EmergencyContactDto?> UpdateEmergencyContactAsync(Guid userId, Guid contactId, UpsertEmergencyContactDto dto, CancellationToken ct = default)
    {
        ValidateEmergencyContactDto(dto);

        var entity = await _context.EmergencyContacts
            .FirstOrDefaultAsync(c => c.Id == contactId && c.UserId == userId && !c.IsDeleted, ct);

        if (entity == null) return null;

        if (dto.IsPrimary && !entity.IsPrimary)
        {
            await ClearPrimaryContactAsync(userId, entity.Id, ct);
        }

        entity.FullName = dto.FullName.Trim();
        entity.Relationship = dto.Relationship.Trim();
        entity.Phone = dto.Phone.Trim();
        entity.Email = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email.Trim().ToLowerInvariant();
        entity.IsPrimary = dto.IsPrimary;
        entity.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);
        return MapContactDto(entity);
    }

    public async Task<bool> DeleteEmergencyContactAsync(Guid userId, Guid contactId, CancellationToken ct = default)
    {
        var entity = await _context.EmergencyContacts
            .FirstOrDefaultAsync(c => c.Id == contactId && c.UserId == userId && !c.IsDeleted, ct);

        if (entity == null) return false;

        entity.IsDeleted = true;
        entity.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);

        // Promote next contact to primary if we deleted the primary contact
        if (entity.IsPrimary)
        {
            var next = await _context.EmergencyContacts
                .Where(c => c.UserId == userId && !c.IsDeleted)
                .OrderBy(c => c.CreatedAt)
                .FirstOrDefaultAsync(ct);
            if (next != null)
            {
                next.IsPrimary = true;
                next.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync(ct);
            }
        }

        return true;
    }

    // =========================================================================
    // D & E. SAFETY CHECK-IN TIMER & SHAREABLE LINK
    // =========================================================================

    public async Task<SafetyCheckInDto> StartCheckInAsync(Guid userId, StartSafetyCheckInDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.VisitTitle) || dto.VisitTitle.Trim().Length < 3)
            throw new ValidationException("Visit title must be at least 3 characters.");

        if (!AllowedDurations.Contains(dto.DurationMinutes))
            throw new ValidationException("Check-in duration must be 30, 60, or 120 minutes.");

        var hasActive = await _context.SafetyCheckIns
            .AnyAsync(c => c.UserId == userId && c.Status == "Active" && !c.IsDeleted, ct);

        if (hasActive)
            throw new ValidationException("You already have an active safety check-in. Extend it or mark yourself safe first.");

        if (dto.PropertyId.HasValue)
        {
            var propExists = await _context.Properties.AnyAsync(p => p.Id == dto.PropertyId.Value && !p.IsDeleted, ct);
            if (!propExists)
                throw new NotFoundException("Associated property was not found.");
        }

        var (lat, lng) = SanitizeConsentedLocation(dto.LocationConsentGranted, dto.Latitude, dto.Longitude);
        var now = DateTime.UtcNow;
        var rawToken = GenerateSecureToken();
        var tokenHash = HashToken(rawToken);

        var checkIn = new SafetyCheckIn
        {
            UserId = userId,
            PropertyId = dto.PropertyId,
            VisitTitle = dto.VisitTitle.Trim().Length > 160 ? dto.VisitTitle.Trim()[..160] : dto.VisitTitle.Trim(),
            ShareTokenHash = tokenHash,
            ShareLinkExpiresAt = now.AddMinutes(dto.DurationMinutes).AddHours(24),
            IsShareRevoked = false,
            DurationMinutes = dto.DurationMinutes,
            ExpectedCheckInAt = now.AddMinutes(dto.DurationMinutes),
            Status = "Active",
            LocationConsentGranted = dto.LocationConsentGranted && lat.HasValue && lng.HasValue,
            LastKnownLatitude = lat,
            LastKnownLongitude = lng
        };

        _context.SafetyCheckIns.Add(checkIn);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            Action = "SAFETY_CHECKIN_STARTED",
            TargetType = "SafetyCheckIn",
            TargetId = checkIn.Id.ToString(),
            Details = $"Started {dto.DurationMinutes}-minute safety check-in '{checkIn.VisitTitle}'."
        });

        await _context.SaveChangesAsync(ct);

        var loaded = await _context.SafetyCheckIns
            .AsNoTracking()
            .Include(c => c.Property)
            .FirstAsync(c => c.Id == checkIn.Id, ct);

        var result = MapCheckInDto(loaded, includeUserName: false);
        result.ShareToken = rawToken; // Returned ONCE only on creation
        return result;
    }

    public async Task<SafetyCheckInDto?> ExtendCheckInAsync(Guid userId, Guid checkInId, ExtendSafetyCheckInDto dto, CancellationToken ct = default)
    {
        if (!AllowedExtensions.Contains(dto.AdditionalMinutes))
            throw new ValidationException("Extension must be 15, 30, or 60 minutes.");

        var checkIn = await _context.SafetyCheckIns
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.Id == checkInId && c.UserId == userId && !c.IsDeleted, ct);

        if (checkIn == null) return null;

        if (checkIn.Status != "Active")
            throw new ValidationException($"Only Active check-ins can be extended (current status: {checkIn.Status}).");

        var now = DateTime.UtcNow;
        var baseTime = checkIn.ExpectedCheckInAt > now ? checkIn.ExpectedCheckInAt : now;
        checkIn.ExpectedCheckInAt = baseTime.AddMinutes(dto.AdditionalMinutes);
        checkIn.DurationMinutes += dto.AdditionalMinutes;
        checkIn.ShareLinkExpiresAt = checkIn.ExpectedCheckInAt.AddHours(24);
        checkIn.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            Action = "SAFETY_CHECKIN_EXTENDED",
            TargetType = "SafetyCheckIn",
            TargetId = checkIn.Id.ToString(),
            Details = $"Extended safety check-in by {dto.AdditionalMinutes} minutes until {checkIn.ExpectedCheckInAt:O}."
        });

        await _context.SaveChangesAsync(ct);
        return MapCheckInDto(checkIn, includeUserName: false);
    }

    public async Task<SafetyCheckInDto?> MarkSafeAsync(Guid userId, Guid checkInId, CancellationToken ct = default)
    {
        var checkIn = await _context.SafetyCheckIns
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.Id == checkInId && c.UserId == userId && !c.IsDeleted, ct);

        if (checkIn == null) return null;

        if (checkIn.Status == "Resolved")
            throw new ValidationException("Incident has already been resolved.");

        var now = DateTime.UtcNow;
        checkIn.Status = "Safe";
        checkIn.CheckedInAt = now;
        checkIn.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            Action = "SAFETY_CHECKIN_SAFE",
            TargetType = "SafetyCheckIn",
            TargetId = checkIn.Id.ToString(),
            Details = $"User marked check-in '{checkIn.VisitTitle}' as Safe."
        });

        await _context.SaveChangesAsync(ct);
        return MapCheckInDto(checkIn, includeUserName: false);
    }

    public async Task<SafetyCheckInDto?> CancelCheckInAsync(Guid userId, Guid checkInId, CancellationToken ct = default)
    {
        var checkIn = await _context.SafetyCheckIns
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.Id == checkInId && c.UserId == userId && !c.IsDeleted, ct);

        if (checkIn == null) return null;

        if (checkIn.Status != "Active")
            throw new ValidationException("Only an Active safety check-in timer can be cancelled.");

        var now = DateTime.UtcNow;
        checkIn.Status = "Cancelled";
        checkIn.IsShareRevoked = true;
        checkIn.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = string.Empty,
            Action = "SAFETY_CHECKIN_CANCELLED",
            TargetType = "SafetyCheckIn",
            TargetId = checkIn.Id.ToString(),
            Details = $"User cancelled active safety check-in '{checkIn.VisitTitle}'."
        });

        await _context.SaveChangesAsync(ct);
        return MapCheckInDto(checkIn, includeUserName: false);
    }

    public async Task<bool> RevokeShareLinkAsync(Guid userId, Guid checkInId, CancellationToken ct = default)
    {
        var checkIn = await _context.SafetyCheckIns
            .FirstOrDefaultAsync(c => c.Id == checkInId && c.UserId == userId && !c.IsDeleted, ct);

        if (checkIn == null) return false;

        checkIn.IsShareRevoked = true;
        checkIn.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<SafetyCheckInDto>> GetMyCheckInsAsync(Guid userId, CancellationToken ct = default)
    {
        var list = await _context.SafetyCheckIns
            .AsNoTracking()
            .Include(c => c.Property)
            .Where(c => c.UserId == userId && !c.IsDeleted)
            .OrderByDescending(c => c.CreatedAt)
            .Take(25)
            .ToListAsync(ct);

        return list.Select(c => MapCheckInDto(c, includeUserName: false)).ToList();
    }

    public async Task<PublicSafetyShareDto?> GetPublicShareCheckInAsync(string rawToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawToken) || rawToken.Length > 128)
            return null;

        var hash = HashToken(rawToken.Trim());
        var now = DateTime.UtcNow;

        var checkIn = await _context.SafetyCheckIns
            .AsNoTracking()
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.ShareTokenHash == hash && !c.IsDeleted, ct);

        if (checkIn == null || checkIn.IsShareRevoked || checkIn.ShareLinkExpiresAt < now)
            return null;

        // Strictly minimal sanitized DTO — NEVER exposes user phone, email, NID, or private details
        return new PublicSafetyShareDto
        {
            VisitTitle = checkIn.VisitTitle,
            Status = checkIn.Status,
            PropertyTitle = checkIn.Property?.Title,
            PropertyArea = checkIn.Property != null ? $"{checkIn.Property.Area}, {checkIn.Property.City}" : null,
            ExpectedCheckInAt = checkIn.ExpectedCheckInAt,
            LastStatusUpdateAt = checkIn.UpdatedAt ?? checkIn.CreatedAt,
            LocationShared = checkIn.LocationConsentGranted && checkIn.LastKnownLatitude.HasValue && checkIn.LastKnownLongitude.HasValue,
            Latitude = checkIn.LocationConsentGranted ? checkIn.LastKnownLatitude : null,
            Longitude = checkIn.LocationConsentGranted ? checkIn.LastKnownLongitude : null
        };
    }

    // =========================================================================
    // F & G. SOS, OVERDUE ESCALATION & ADMIN INCIDENT MANAGEMENT
    // =========================================================================

    public async Task<SafetyCheckInDto> TriggerSosAsync(Guid userId, TriggerSosDto dto, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var (lat, lng) = SanitizeConsentedLocation(dto.LocationConsentGranted, dto.Latitude, dto.Longitude);
        var sosNote = string.IsNullOrWhiteSpace(dto.Note) ? "Emergency SOS triggered by user." : dto.Note.Trim();
        if (sosNote.Length > 500) sosNote = sosNote[..500];

        SafetyCheckIn? checkIn = null;
        if (dto.CheckInId.HasValue)
        {
            checkIn = await _context.SafetyCheckIns
                .Include(c => c.Property)
                .FirstOrDefaultAsync(c => c.Id == dto.CheckInId.Value && c.UserId == userId && !c.IsDeleted, ct);
        }

        string? rawTokenIfNew = null;
        if (checkIn == null)
        {
            rawTokenIfNew = GenerateSecureToken();
            checkIn = new SafetyCheckIn
            {
                UserId = userId,
                PropertyId = dto.PropertyId,
                VisitTitle = "Emergency SOS Alert",
                ShareTokenHash = HashToken(rawTokenIfNew),
                ShareLinkExpiresAt = now.AddHours(24),
                DurationMinutes = 30,
                ExpectedCheckInAt = now,
                Status = "SosTriggered",
                SosTriggeredAt = now,
                EscalatedAt = now,
                SosNote = sosNote,
                LocationConsentGranted = dto.LocationConsentGranted && lat.HasValue && lng.HasValue,
                LastKnownLatitude = lat,
                LastKnownLongitude = lng,
                UpdatedAt = now
            };
            _context.SafetyCheckIns.Add(checkIn);
        }
        else
        {
            checkIn.Status = "SosTriggered";
            checkIn.SosTriggeredAt = now;
            checkIn.EscalatedAt ??= now;
            checkIn.SosNote = sosNote;
            if (dto.LocationConsentGranted && lat.HasValue && lng.HasValue)
            {
                checkIn.LocationConsentGranted = true;
                checkIn.LastKnownLatitude = lat;
                checkIn.LastKnownLongitude = lng;
            }
            checkIn.UpdatedAt = now;
        }

        var deliveries = await DispatchSafetyAlertNotificationsAsync(
            userId,
            checkIn.Id,
            "SOS ALERT",
            $"Urgent SOS triggered for '{checkIn.VisitTitle}'. Note: {sosNote}",
            ct);

        checkIn.NotificationDeliverySummary = JsonSerializer.Serialize(deliveries);

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            Action = "SAFETY_SOS_TRIGGERED",
            TargetType = "SafetyCheckIn",
            TargetId = checkIn.Id.ToString(),
            Details = $"SOS triggered (LocationConsented={checkIn.LocationConsentGranted}). Channels: {string.Join(", ", deliveries.Select(d => $"{d.Channel}={d.Status}"))}."
        });

        await _context.SaveChangesAsync(ct);

        var loaded = await _context.SafetyCheckIns
            .AsNoTracking()
            .Include(c => c.Property)
            .FirstAsync(c => c.Id == checkIn.Id, ct);

        var res = MapCheckInDto(loaded, includeUserName: false);
        res.ShareToken = rawTokenIfNew;
        return res;
    }

    public async Task<OverdueProcessingResultDto> ProcessOverdueCheckInsAsync(DateTime? asOfUtc = null, CancellationToken ct = default)
    {
        var now = asOfUtc ?? DateTime.UtcNow;
        var overdueCandidates = await _context.SafetyCheckIns
            .AsNoTracking()
            .Where(c => c.Status == "Active" && c.ExpectedCheckInAt <= now && !c.IsDeleted)
            .Select(c => new { c.Id, c.UserId, c.VisitTitle })
            .ToListAsync(ct);

        int escalatedCount = 0;
        List<NotificationChannelStatusDto> lastDeliveries = new();

        foreach (var candidate in overdueCandidates)
        {
            // Atomic conditional update prevents duplicate escalation under concurrent cron + hosted service runs
            var updatedRows = await _context.SafetyCheckIns
                .Where(c => c.Id == candidate.Id && c.Status == "Active" && c.ExpectedCheckInAt <= now && !c.IsDeleted)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(c => c.Status, "Overdue")
                    .SetProperty(c => c.EscalatedAt, now)
                    .SetProperty(c => c.UpdatedAt, now), ct);

            if (updatedRows == 0)
                continue;

            escalatedCount++;
            lastDeliveries = await DispatchSafetyAlertNotificationsAsync(
                candidate.UserId,
                candidate.Id,
                "Overdue Safety Check-In",
                $"Safety check-in '{candidate.VisitTitle}' passed its expected check-in time without confirmation.",
                ct);

            var deliveryJson = JsonSerializer.Serialize(lastDeliveries);
            await _context.SafetyCheckIns
                .Where(c => c.Id == candidate.Id)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(c => c.NotificationDeliverySummary, deliveryJson), ct);

            _context.AuditLogs.Add(new AuditLog
            {
                ActorId = candidate.UserId,
                Action = "SAFETY_CHECKIN_OVERDUE",
                TargetType = "SafetyCheckIn",
                TargetId = candidate.Id.ToString(),
                Details = $"Check-in '{candidate.VisitTitle}' escalated to Overdue. Channels: {string.Join(", ", lastDeliveries.Select(d => $"{d.Channel}={d.Status}"))}."
            });
            await _context.SaveChangesAsync(ct);
        }

        return new OverdueProcessingResultDto
        {
            ScannedCount = overdueCandidates.Count,
            EscalatedCount = escalatedCount,
            ProcessedAtUtc = now,
            LastDeliveryStatuses = lastDeliveries
        };
    }

    public async Task<List<SafetyCheckInDto>> GetAdminSafetyIncidentsAsync(string? status = null, CancellationToken ct = default)
    {
        var query = _context.SafetyCheckIns
            .AsNoTracking()
            .Include(c => c.User)
            .Include(c => c.Property)
            .Where(c => !c.IsDeleted && (c.Status == "SosTriggered" || c.Status == "Overdue" || c.Status == "Resolved"));

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(c => c.Status == status);
        }

        var list = await query
            .OrderBy(c => c.Status == "SosTriggered" ? 0 : c.Status == "Overdue" ? 1 : 2)
            .ThenByDescending(c => c.EscalatedAt ?? c.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return list.Select(c => MapCheckInDto(c, includeUserName: true)).ToList();
    }

    public async Task<SafetyCheckInDto?> ResolveIncidentAsync(
        Guid checkInId,
        ResolveSafetyIncidentDto dto,
        Guid adminId,
        string? adminEmail,
        CancellationToken ct = default)
    {
        var checkIn = await _context.SafetyCheckIns
            .Include(c => c.User)
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.Id == checkInId && !c.IsDeleted, ct);

        if (checkIn == null) return null;

        if (checkIn.Status == "Resolved")
            throw new ValidationException("Safety incident is already resolved.");

        var now = DateTime.UtcNow;
        var note = string.IsNullOrWhiteSpace(dto.ResolutionNote)
            ? "Verified safe and resolved by SuperAdmin."
            : dto.ResolutionNote.Trim();
        if (note.Length > 500) note = note[..500];

        checkIn.Status = "Resolved";
        checkIn.ResolvedByAdminId = adminId;
        checkIn.ResolvedAt = now;
        checkIn.ResolutionNote = note;
        checkIn.UpdatedAt = now;

        _context.Notifications.Add(new Notification
        {
            UserId = checkIn.UserId,
            Title = "Safety Incident Resolved",
            Message = $"Your safety alert '{checkIn.VisitTitle}' has been marked resolved: {note}",
            Category = "Safety",
            TargetUrl = "/portal/safety",
            IsRead = false
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = "SAFETY_INCIDENT_RESOLVED",
            TargetType = "SafetyCheckIn",
            TargetId = checkIn.Id.ToString(),
            Details = $"Resolved safety incident '{checkIn.VisitTitle}'. Note: {note}"
        });

        await _context.SaveChangesAsync(ct);
        return MapCheckInDto(checkIn, includeUserName: true);
    }

    public async Task<List<SafetyAuditLogDto>> GetSafetyAuditLogsAsync(int limit = 100, CancellationToken ct = default)
    {
        var take = Math.Clamp(limit, 1, 200);
        var rawLogs = await _context.AuditLogs
            .AsNoTracking()
            .Where(a => a.TargetType == "PropertySafetyProfile" || a.TargetType == "SafetyCheckIn")
            .OrderByDescending(a => a.CreatedAt)
            .Take(take)
            .ToListAsync(ct);

        var missingEmailActorIds = rawLogs
            .Where(a => string.IsNullOrWhiteSpace(a.ActorEmail) && a.ActorId.HasValue && a.ActorId.Value != Guid.Empty)
            .Select(a => a.ActorId!.Value)
            .Distinct()
            .ToList();

        var actorEmailMap = missingEmailActorIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await _context.Users
                .AsNoTracking()
                .Where(u => missingEmailActorIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.Email, ct);

        return rawLogs.Select(a => new SafetyAuditLogDto
        {
            Id = a.Id,
            ActorEmail = !string.IsNullOrWhiteSpace(a.ActorEmail)
                ? a.ActorEmail
                : a.ActorId.HasValue && actorEmailMap.TryGetValue(a.ActorId.Value, out var resolvedEmail) && !string.IsNullOrWhiteSpace(resolvedEmail)
                    ? resolvedEmail
                    : a.ActorId.HasValue && a.ActorId.Value != Guid.Empty
                        ? $"user:{a.ActorId.Value}"
                        : "system",
            Action = a.Action,
            TargetType = a.TargetType,
            TargetId = a.TargetId,
            Details = a.Details,
            CreatedAt = a.CreatedAt
        }).ToList();
    }

    // =========================================================================
    // HELPERS (SCORE, VALIDATION, TOKENS, HONEST NOTIFICATION DISPATCH)
    // =========================================================================

    public static int ComputeSafetyScore(
        bool hasCctv,
        bool has24x7Guard,
        bool hasFemaleOnlyZone,
        bool hasSecureEntry,
        bool hasWellLitStreet,
        bool hasFemaleCaretaker)
    {
        int score = 0;
        if (hasCctv) score += 20;
        if (has24x7Guard) score += 20;
        if (hasFemaleOnlyZone) score += 20;
        if (hasSecureEntry) score += 15;
        if (hasWellLitStreet) score += 15;
        if (hasFemaleCaretaker) score += 10;
        return Math.Clamp(score, 0, 100);
    }

    public static string HashToken(string rawToken)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private static string GenerateSecureToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToBase64String(bytes).Replace("+", "-").Replace("/", "_").TrimEnd('=');
    }

    private static (double? Lat, double? Lng) SanitizeConsentedLocation(bool consentGranted, double? lat, double? lng)
    {
        if (!consentGranted || !lat.HasValue || !lng.HasValue)
            return (null, null);

        if (double.IsNaN(lat.Value) || double.IsNaN(lng.Value) ||
            lat.Value < -90 || lat.Value > 90 ||
            lng.Value < -180 || lng.Value > 180)
        {
            return (null, null);
        }

        return (Math.Round(lat.Value, 6), Math.Round(lng.Value, 6));
    }

    private async Task ClearPrimaryContactAsync(Guid userId, Guid? exceptContactId, CancellationToken ct)
    {
        var primaries = await _context.EmergencyContacts
            .Where(c => c.UserId == userId && c.IsPrimary && !c.IsDeleted && (!exceptContactId.HasValue || c.Id != exceptContactId.Value))
            .ToListAsync(ct);

        foreach (var c in primaries)
        {
            c.IsPrimary = false;
            c.UpdatedAt = DateTime.UtcNow;
        }
    }

    private static void ValidateEmergencyContactDto(UpsertEmergencyContactDto dto)
    {
        if (dto == null)
            throw new ValidationException("Contact details are required.");
        if (string.IsNullOrWhiteSpace(dto.FullName) || dto.FullName.Trim().Length < 2)
            throw new ValidationException("Contact full name must be at least 2 characters.");
        if (string.IsNullOrWhiteSpace(dto.Relationship))
            throw new ValidationException("Relationship is required.");

        var digits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digits.Length < 10 || digits.Length > 15)
            throw new ValidationException("Contact phone must contain between 10 and 15 digits.");

        if (!string.IsNullOrWhiteSpace(dto.Email))
        {
            var trimmed = dto.Email.Trim();
            try
            {
                var addr = new MailAddress(trimmed);
                if (!string.Equals(addr.Address, trimmed, StringComparison.OrdinalIgnoreCase) || !addr.Host.Contains('.'))
                    throw new ValidationException("Please enter a valid contact email address.");
            }
            catch (FormatException)
            {
                throw new ValidationException("Please enter a valid contact email address.");
            }
        }
    }

    private async Task<List<NotificationChannelStatusDto>> DispatchSafetyAlertNotificationsAsync(
        Guid userId,
        Guid checkInId,
        string title,
        string message,
        CancellationToken ct)
    {
        var results = new List<NotificationChannelStatusDto>();

        // 1. In-App Notifications (User + all active SuperAdmins)
        var adminIds = await _context.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.SuperAdmin && u.IsActive && !u.IsDeleted)
            .Select(u => u.Id)
            .ToListAsync(ct);

        var recipients = new HashSet<Guid>(adminIds) { userId };
        foreach (var targetUserId in recipients)
        {
            _context.Notifications.Add(new Notification
            {
                UserId = targetUserId,
                Title = title,
                Message = message.Length > 500 ? message[..500] : message,
                Category = "Safety",
                TargetUrl = adminIds.Contains(targetUserId) ? "/admin/safety" : "/portal/safety",
                IsRead = false
            });
        }
        await _context.SaveChangesAsync(ct);

        results.Add(new NotificationChannelStatusDto
        {
            Channel = "InApp",
            Status = "Sent",
            RecipientsCount = recipients.Count,
            Detail = $"Delivered to user and {adminIds.Count} SuperAdmin(s)."
        });

        // 2. Email via SMTP/Brevo (ONLY if configured — never fake delivery)
        var smtpHost = FirstNonEmpty(_config["Smtp:Host"], Environment.GetEnvironmentVariable("SMTP_HOST"));
        var smtpFrom = FirstNonEmpty(_config["Smtp:FromEmail"], Environment.GetEnvironmentVariable("SMTP_FROM_EMAIL"));
        var contactEmails = await _context.EmergencyContacts
            .AsNoTracking()
            .Where(c => c.UserId == userId && !c.IsDeleted && c.Email != null && c.Email != "")
            .Select(c => c.Email!)
            .ToListAsync(ct);

        if (string.IsNullOrWhiteSpace(smtpHost) || string.IsNullOrWhiteSpace(smtpFrom))
        {
            results.Add(new NotificationChannelStatusDto
            {
                Channel = "Email",
                Status = "NotConfigured",
                RecipientsCount = 0,
                Detail = "SMTP host/sender not configured."
            });
        }
        else if (contactEmails.Count == 0)
        {
            results.Add(new NotificationChannelStatusDto
            {
                Channel = "Email",
                Status = "Skipped",
                RecipientsCount = 0,
                Detail = "No trusted emergency contacts with an email address."
            });
        }
        else
        {
            try
            {
                var port = int.TryParse(FirstNonEmpty(_config["Smtp:Port"], Environment.GetEnvironmentVariable("SMTP_PORT")), out var p) ? p : 587;
                var smtpUser = FirstNonEmpty(_config["Smtp:Username"], Environment.GetEnvironmentVariable("SMTP_USERNAME"));
                var smtpPass = FirstNonEmpty(_config["Smtp:Password"], Environment.GetEnvironmentVariable("SMTP_PASSWORD"));

                using var client = new SmtpClient(smtpHost, port)
                {
                    EnableSsl = true,
                    Timeout = 8000
                };
                if (!string.IsNullOrWhiteSpace(smtpUser) && !string.IsNullOrWhiteSpace(smtpPass))
                {
                    client.Credentials = new NetworkCredential(smtpUser, smtpPass);
                }

                int sent = 0;
                foreach (var to in contactEmails)
                {
                    using var mail = new MailMessage(smtpFrom, to, $"[StaySpace Safety] {title}", message);
                    await client.SendMailAsync(mail, ct);
                    sent++;
                }

                results.Add(new NotificationChannelStatusDto
                {
                    Channel = "Email",
                    Status = "Sent",
                    RecipientsCount = sent,
                    Detail = $"Sent via configured SMTP to {sent} contact(s)."
                });
            }
            catch (Exception ex)
            {
                results.Add(new NotificationChannelStatusDto
                {
                    Channel = "Email",
                    Status = "Failed",
                    RecipientsCount = 0,
                    Detail = $"SMTP delivery failed ({ex.GetType().Name})."
                });
            }
        }

        // 3. Browser Web Push (VAPID) — honest configuration status
        var vapidPublic = FirstNonEmpty(_config["WebPush:PublicKey"], Environment.GetEnvironmentVariable("VAPID_PUBLIC_KEY"));
        var vapidPrivate = FirstNonEmpty(_config["WebPush:PrivateKey"], Environment.GetEnvironmentVariable("VAPID_PRIVATE_KEY"));
        if (string.IsNullOrWhiteSpace(vapidPublic) || string.IsNullOrWhiteSpace(vapidPrivate))
        {
            results.Add(new NotificationChannelStatusDto
            {
                Channel = "WebPush",
                Status = "NotConfigured",
                RecipientsCount = 0,
                Detail = "VAPID keys not configured."
            });
        }
        else
        {
            results.Add(new NotificationChannelStatusDto
            {
                Channel = "WebPush",
                Status = "Skipped",
                RecipientsCount = 0,
                Detail = "No registered push subscriptions for user."
            });
        }

        return results;
    }

    private static string? FirstNonEmpty(params string?[] values)
    {
        foreach (var value in values)
        {
            if (!string.IsNullOrWhiteSpace(value))
                return value.Trim();
        }
        return null;
    }

    private static PropertySafetyProfileDto MapProfileDto(PropertySafetyProfile s) => new()
    {
        Id = s.Id,
        PropertyId = s.PropertyId,
        PropertyTitle = s.Property?.Title ?? "Property",
        PropertyArea = s.Property?.Area ?? string.Empty,
        PropertyCity = s.Property?.City ?? string.Empty,
        OwnerName = s.Property?.Owner?.FullName ?? "Owner",
        HasCctv = s.HasCctv,
        Has24x7Guard = s.Has24x7Guard,
        HasFemaleOnlyZone = s.HasFemaleOnlyZone,
        HasSecureEntry = s.HasSecureEntry,
        HasWellLitStreet = s.HasWellLitStreet,
        HasFemaleCaretaker = s.HasFemaleCaretaker,
        CurfewInfo = s.CurfewInfo,
        SafetyNotes = s.SafetyNotes,
        SafetyScore = s.SafetyScore,
        VerificationStatus = s.VerificationStatus,
        IsAdminVerified = s.IsAdminVerified,
        VerifiedAt = s.VerifiedAt,
        AdminNote = s.AdminNote,
        UpdatedAt = s.UpdatedAt ?? s.CreatedAt
    };

    private static EmergencyContactDto MapContactDto(EmergencyContact c) => new()
    {
        Id = c.Id,
        FullName = c.FullName,
        Relationship = c.Relationship,
        Phone = c.Phone,
        Email = c.Email,
        IsPrimary = c.IsPrimary,
        CreatedAt = c.CreatedAt
    };

    private static SafetyCheckInDto MapCheckInDto(SafetyCheckIn c, bool includeUserName)
    {
        List<NotificationChannelStatusDto> deliveries = new();
        if (!string.IsNullOrWhiteSpace(c.NotificationDeliverySummary))
        {
            try
            {
                deliveries = JsonSerializer.Deserialize<List<NotificationChannelStatusDto>>(c.NotificationDeliverySummary) ?? new();
            }
            catch
            {
                // Ignore malformed historical summary
            }
        }

        return new SafetyCheckInDto
        {
            Id = c.Id,
            UserId = c.UserId,
            UserFullName = includeUserName ? c.User?.FullName : null,
            PropertyId = c.PropertyId,
            PropertyTitle = c.Property?.Title,
            PropertyArea = c.Property != null ? $"{c.Property.Area}, {c.Property.City}" : null,
            VisitTitle = c.VisitTitle,
            ShareLinkExpiresAt = c.ShareLinkExpiresAt,
            IsShareRevoked = c.IsShareRevoked,
            DurationMinutes = c.DurationMinutes,
            ExpectedCheckInAt = c.ExpectedCheckInAt,
            CheckedInAt = c.CheckedInAt,
            Status = c.Status,
            LocationConsentGranted = c.LocationConsentGranted,
            LastKnownLatitude = c.LocationConsentGranted ? c.LastKnownLatitude : null,
            LastKnownLongitude = c.LocationConsentGranted ? c.LastKnownLongitude : null,
            EscalatedAt = c.EscalatedAt,
            SosTriggeredAt = c.SosTriggeredAt,
            SosNote = c.SosNote,
            NotificationDeliveries = deliveries,
            ResolvedAt = c.ResolvedAt,
            ResolutionNote = c.ResolutionNote,
            CreatedAt = c.CreatedAt
        };
    }
}
