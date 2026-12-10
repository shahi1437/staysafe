using System.Text;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Roadmap;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class GrowthAndPrivacyService : IGrowthAndPrivacyService
{
    private readonly StaySpaceDbContext _context;

    public GrowthAndPrivacyService(StaySpaceDbContext context)
    {
        _context = context;
    }

    // --- Neighborhood Q&A ---
    public async Task<List<PropertyQuestionDto>> GetPropertyQuestionsAsync(Guid propertyId, CancellationToken ct = default)
    {
        var list = await _context.PropertyQuestions
            .AsNoTracking()
            .Include(q => q.AskedByUser)
            .Where(q => q.PropertyId == propertyId && !q.IsDeleted)
            .OrderByDescending(q => q.CreatedAt)
            .Take(50)
            .ToListAsync(ct);

        return list.Select(q => new PropertyQuestionDto
        {
            Id = q.Id,
            PropertyId = q.PropertyId,
            AskedByName = (q.AskedByUser.FullName ?? "Member").Split(' ').FirstOrDefault() ?? "Member",
            QuestionText = q.QuestionText,
            AnswerText = q.AnswerText,
            CreatedAt = q.CreatedAt,
            AnsweredAt = q.AnsweredAt
        }).ToList();
    }

    public async Task<PropertyQuestionDto> AskQuestionAsync(Guid propertyId, Guid userId, CreatePropertyQuestionDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.QuestionText) || dto.QuestionText.Trim().Length < 5)
            throw new ValidationException("Question must be at least 5 characters.");

        var exists = await _context.Properties.AsNoTracking().AnyAsync(p => p.Id == propertyId && p.IsApproved && !p.IsDeleted, ct);
        if (!exists) throw new NotFoundException("Approved property not found.");

        var user = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        var q = new PropertyQuestion
        {
            PropertyId = propertyId,
            AskedByUserId = userId,
            QuestionText = dto.QuestionText.Trim()
        };
        _context.PropertyQuestions.Add(q);
        await _context.SaveChangesAsync(ct);

        return new PropertyQuestionDto
        {
            Id = q.Id,
            PropertyId = q.PropertyId,
            AskedByName = (user.FullName ?? "Member").Split(' ').FirstOrDefault() ?? "Member",
            QuestionText = q.QuestionText,
            CreatedAt = q.CreatedAt
        };
    }

    public async Task<PropertyQuestionDto?> AnswerQuestionAsync(Guid questionId, Guid ownerId, AnswerPropertyQuestionDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.AnswerText))
            throw new ValidationException("Answer text is required.");

        var q = await _context.PropertyQuestions
            .Include(x => x.Property)
            .Include(x => x.AskedByUser)
            .FirstOrDefaultAsync(x => x.Id == questionId && !x.IsDeleted, ct);
        if (q == null) return null;
        if (q.Property.OwnerId != ownerId)
            throw new UnauthorizedAccessException("Only the property owner can answer questions on this listing.");

        q.AnswerText = dto.AnswerText.Trim();
        q.AnsweredByUserId = ownerId;
        q.AnsweredAt = DateTime.UtcNow;
        q.UpdatedAt = q.AnsweredAt;
        await _context.SaveChangesAsync(ct);

        return new PropertyQuestionDto
        {
            Id = q.Id,
            PropertyId = q.PropertyId,
            AskedByName = (q.AskedByUser.FullName ?? "Member").Split(' ').FirstOrDefault() ?? "Member",
            QuestionText = q.QuestionText,
            AnswerText = q.AnswerText,
            CreatedAt = q.CreatedAt,
            AnsweredAt = q.AnsweredAt
        };
    }

    // --- Visit Scheduler & ICS Download ---
    public async Task<VisitScheduleDto> RequestVisitAsync(Guid seekerId, CreateVisitScheduleDto dto, CancellationToken ct = default)
    {
        if (dto == null || dto.PropertyId == Guid.Empty)
            throw new ValidationException("PropertyId is required.");
        if (dto.ScheduledStartUtc <= DateTime.UtcNow.AddMinutes(15))
            throw new ValidationException("Visit must be scheduled at least 15 minutes in the future.");

        var prop = await _context.Properties.Include(p => p.Owner).FirstOrDefaultAsync(p => p.Id == dto.PropertyId && p.IsApproved && !p.IsDeleted, ct);
        if (prop == null) throw new NotFoundException("Property not found.");
        if (prop.OwnerId == seekerId) throw new ValidationException("Owner cannot schedule a visit to their own property.");

        var seeker = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == seekerId, ct);
        var visit = new PropertyVisitSchedule
        {
            PropertyId = prop.Id,
            SeekerId = seekerId,
            OwnerId = prop.OwnerId,
            ScheduledStartUtc = DateTime.SpecifyKind(dto.ScheduledStartUtc, DateTimeKind.Utc),
            DurationMinutes = Math.Clamp(dto.DurationMinutes > 0 ? dto.DurationMinutes : 30, 15, 120),
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
            Status = "Requested"
        };

        _context.PropertyVisitSchedules.Add(visit);
        _context.Notifications.Add(new Notification
        {
            UserId = prop.OwnerId,
            Title = "New Property Visit Request",
            Message = $"{seeker.FullName} requested a visit for '{prop.Title}' on {visit.ScheduledStartUtc:dd MMM yyyy HH:mm} UTC.",
            Category = "Visit",
            TargetUrl = "/portal/owner/bookings",
            IsRead = false
        });
        await _context.SaveChangesAsync(ct);

        return new VisitScheduleDto
        {
            Id = visit.Id,
            PropertyId = prop.Id,
            PropertyTitle = prop.Title,
            PropertyArea = $"{prop.Area}, {prop.City}",
            SeekerId = seekerId,
            SeekerName = seeker.FullName,
            OwnerId = prop.OwnerId,
            OwnerName = prop.Owner.FullName,
            ScheduledStartUtc = visit.ScheduledStartUtc,
            DurationMinutes = visit.DurationMinutes,
            Notes = visit.Notes,
            Status = visit.Status
        };
    }

    public async Task<List<VisitScheduleDto>> GetMyVisitsAsync(Guid userId, CancellationToken ct = default)
    {
        var list = await _context.PropertyVisitSchedules
            .AsNoTracking()
            .Include(v => v.Property)
            .Include(v => v.Seeker)
            .Include(v => v.Owner)
            .Where(v => !v.IsDeleted && (v.SeekerId == userId || v.OwnerId == userId))
            .OrderByDescending(v => v.ScheduledStartUtc)
            .Take(50)
            .ToListAsync(ct);

        return list.Select(v => new VisitScheduleDto
        {
            Id = v.Id,
            PropertyId = v.PropertyId,
            PropertyTitle = v.Property.Title,
            PropertyArea = $"{v.Property.Area}, {v.Property.City}",
            SeekerId = v.SeekerId,
            SeekerName = v.Seeker.FullName,
            OwnerId = v.OwnerId,
            OwnerName = v.Owner.FullName,
            ScheduledStartUtc = v.ScheduledStartUtc,
            DurationMinutes = v.DurationMinutes,
            Notes = v.Notes,
            Status = v.Status
        }).ToList();
    }

    public async Task<VisitScheduleDto?> UpdateVisitStatusAsync(Guid visitId, Guid actorId, string status, CancellationToken ct = default)
    {
        var allowed = new[] { "Confirmed", "Cancelled", "Completed" };
        if (!allowed.Contains(status, StringComparer.OrdinalIgnoreCase))
            throw new ValidationException("Status must be Confirmed, Cancelled, or Completed.");

        var visit = await _context.PropertyVisitSchedules
            .Include(v => v.Property)
            .Include(v => v.Seeker)
            .Include(v => v.Owner)
            .FirstOrDefaultAsync(v => v.Id == visitId && !v.IsDeleted, ct);
        if (visit == null) return null;
        if (visit.OwnerId != actorId && visit.SeekerId != actorId)
            throw new UnauthorizedAccessException("Not authorized to update this visit.");

        var normalized = allowed.First(s => s.Equals(status, StringComparison.OrdinalIgnoreCase));
        if (normalized == "Confirmed" && visit.OwnerId != actorId)
            throw new UnauthorizedAccessException("Only the property owner can confirm a visit slot.");

        visit.Status = normalized;
        visit.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);

        return new VisitScheduleDto
        {
            Id = visit.Id,
            PropertyId = visit.PropertyId,
            PropertyTitle = visit.Property.Title,
            PropertyArea = $"{visit.Property.Area}, {visit.Property.City}",
            SeekerId = visit.SeekerId,
            SeekerName = visit.Seeker.FullName,
            OwnerId = visit.OwnerId,
            OwnerName = visit.Owner.FullName,
            ScheduledStartUtc = visit.ScheduledStartUtc,
            DurationMinutes = visit.DurationMinutes,
            Notes = visit.Notes,
            Status = visit.Status
        };
    }

    public async Task<string?> GenerateVisitIcsAsync(Guid visitId, Guid userId, CancellationToken ct = default)
    {
        var v = await _context.PropertyVisitSchedules
            .AsNoTracking()
            .Include(x => x.Property)
            .FirstOrDefaultAsync(x => x.Id == visitId && !x.IsDeleted, ct);
        if (v == null) return null;
        if (v.SeekerId != userId && v.OwnerId != userId)
            throw new UnauthorizedAccessException("Not authorized to download this calendar invite.");

        var start = v.ScheduledStartUtc.ToUniversalTime().ToString("yyyyMMdd'T'HHmmss'Z'");
        var end = v.ScheduledStartUtc.ToUniversalTime().AddMinutes(v.DurationMinutes).ToString("yyyyMMdd'T'HHmmss'Z'");
        var summary = SanitizeIcsText($"StaySpace Property Visit: {v.Property.Title}");
        var location = SanitizeIcsText($"{v.Property.Area}, {v.Property.City}");

        return string.Join("\r\n",
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//StaySpace BD//Visit Scheduler//EN",
            "BEGIN:VEVENT",
            $"UID:visit-{v.Id}@staysafe-bd.vercel.app",
            $"DTSTAMP:{DateTime.UtcNow:yyyyMMdd'T'HHmmss'Z'}",
            $"DTSTART:{start}",
            $"DTEND:{end}",
            $"SUMMARY:{summary}",
            $"LOCATION:{location}",
            "END:VEVENT",
            "END:VCALENDAR");
    }

    // --- Personal Data Export & Account Deletion (Legal/Financial Retention Safe) ---
    public async Task<object> ExportMyPersonalDataAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
            ?? throw new NotFoundException("User account not found.");

        var bookings = await _context.Bookings.AsNoTracking().Where(b => b.SeekerId == userId && !b.IsDeleted)
            .Select(b => new { b.Id, b.PropertyId, b.Status, b.MoveInDate, b.CreatedAt }).ToListAsync(ct);
        var contacts = await _context.EmergencyContacts.AsNoTracking().Where(c => c.UserId == userId && !c.IsDeleted)
            .Select(c => new { c.FullName, c.Relationship, c.Phone, c.Email, c.IsPrimary }).ToListAsync(ct);
        var checkIns = await _context.SafetyCheckIns.AsNoTracking().Where(c => c.UserId == userId && !c.IsDeleted)
            .Select(c => new { c.VisitTitle, c.Status, c.ExpectedCheckInAt, c.CreatedAt }).ToListAsync(ct);
        var agreements = await _context.RentalAgreements.AsNoTracking().Where(a => (a.TenantId == userId || a.OwnerId == userId) && !a.IsDeleted)
            .Select(a => new { a.AgreementNumber, a.Status, a.VersionNumber, a.MonthlyRent, a.StartDate, a.EndDate }).ToListAsync(ct);

        return new
        {
            exportedAtUtc = DateTime.UtcNow,
            profile = new { user.Id, user.FullName, user.Email, user.Phone, Role = user.Role.ToString(), user.CreatedAt },
            bookings,
            emergencyContacts = contacts,
            safetyCheckIns = checkIns,
            agreements
        };
    }

    public async Task<bool> DeleteAndAnonymizeAccountAsync(Guid userId, DeleteAccountRequestDto dto, CancellationToken ct = default)
    {
        if (dto == null || !string.Equals(dto.ConfirmationText?.Trim(), "DELETE MY ACCOUNT", StringComparison.Ordinal))
            throw new ValidationException("Please type 'DELETE MY ACCOUNT' exactly to confirm permanent account deletion.");

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct);
        if (user == null) return false;

        var now = DateTime.UtcNow;
        var anonSuffix = userId.ToString("N")[..10];
        var oldEmail = user.Email;

        // Anonymize PII while preserving legal/financial ledger integrity (bookings, invoices, agreements, audit logs)
        user.FullName = $"Deleted User {anonSuffix}";
        user.Email = $"deleted.{anonSuffix}@anonymized.stayspace.local";
        user.Phone = "00000000000";
        user.PasswordHash = "ACCOUNT_DELETED";
        user.IsActive = false;
        user.IsDeleted = true;
        user.UpdatedAt = now;

        // Soft-delete private emergency contacts and roommate opt-in
        var contacts = await _context.EmergencyContacts.Where(c => c.UserId == userId && !c.IsDeleted).ToListAsync(ct);
        foreach (var c in contacts) { c.IsDeleted = true; c.UpdatedAt = now; }

        var roommate = await _context.RoommateProfiles.FirstOrDefaultAsync(r => r.UserId == userId && !r.IsDeleted, ct);
        if (roommate != null) { roommate.IsOptedIn = false; roommate.IsDeleted = true; roommate.UpdatedAt = now; }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = oldEmail,
            Action = "ACCOUNT_DELETED_ANONYMIZED",
            TargetType = "ApplicationUser",
            TargetId = userId.ToString(),
            Details = "User requested account deletion; PII anonymized while retaining legal/financial records."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    // --- Admin Bulk Moderation & CSV Export ---
    public async Task<BulkModerationResultDto> BulkModeratePropertiesAsync(
        BulkModeratePropertiesDto dto,
        Guid adminId,
        string? adminEmail,
        CancellationToken ct = default)
    {
        if (dto == null || dto.PropertyIds == null || dto.PropertyIds.Count == 0)
            throw new ValidationException("At least one PropertyId is required.");
        if (dto.PropertyIds.Count > 50)
            throw new ValidationException("Bulk moderation is limited to 50 properties per request.");

        var ids = dto.PropertyIds.Distinct().ToList();
        var props = await _context.Properties.Where(p => ids.Contains(p.Id) && !p.IsDeleted).ToListAsync(ct);
        var now = DateTime.UtcNow;

        foreach (var p in props)
        {
            p.IsApproved = dto.Approve;
            p.IsActive = dto.Approve;
            p.UpdatedAt = now;
        }

        var actionName = dto.Approve ? "BULK_APPROVE" : "BULK_REJECT";
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = $"PROPERTY_{actionName}",
            TargetType = "Property",
            TargetId = $"{props.Count} properties",
            Details = $"SuperAdmin executed {actionName} on {props.Count}/{ids.Count} properties. Reason: {dto.Reason ?? "n/a"}"
        });

        await _context.SaveChangesAsync(ct);
        return new BulkModerationResultDto { RequestedCount = ids.Count, UpdatedCount = props.Count, Action = actionName };
    }

    public async Task<string> ExportPropertiesCsvForAdminAsync(CancellationToken ct = default)
    {
        var props = await _context.Properties
            .AsNoTracking()
            .Include(p => p.Owner)
            .Where(p => !p.IsDeleted)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.AppendLine("Id,Title,Area,City,BaseRent,RoomCount,IsApproved,IsActive,IsVerified,OwnerName,CreatedAtUtc");
        foreach (var p in props)
        {
            sb.AppendLine(string.Join(",",
                CsvCell(p.Id.ToString()),
                CsvCell(p.Title),
                CsvCell(p.Area),
                CsvCell(p.City),
                p.BaseRent.ToString("F2"),
                p.RoomCount,
                p.IsApproved,
                p.IsActive,
                p.IsVerified,
                CsvCell(p.Owner?.FullName ?? string.Empty),
                p.CreatedAt.ToString("O")));
        }
        return sb.ToString();
    }

    private static string CsvCell(string value)
    {
        // Guard against CSV formula injection (=, +, -, @)
        var v = value ?? string.Empty;
        if (v.Length > 0 && (v[0] == '=' || v[0] == '+' || v[0] == '-' || v[0] == '@'))
            v = "'" + v;
        return $"\"{v.Replace("\"", "\"\"")}\"";
    }

    private static string SanitizeIcsText(string input)
        => input.Replace("\r", " ").Replace("\n", " ").Replace(",", "\\,").Replace(";", "\\;");
}
