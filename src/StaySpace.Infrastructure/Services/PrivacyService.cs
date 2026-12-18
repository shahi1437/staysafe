using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PrivacyService : IPrivacyService
{
    private readonly StaySpaceDbContext _context;

    public PrivacyService(StaySpaceDbContext context) => _context = context;

    public async Task<Dictionary<string, object?>> ExportAsync(Guid userId, CancellationToken ct = default)
    {
        var account = await _context.Users.AsNoTracking()
            .Where(u => u.Id == userId && !u.IsDeleted)
            .Select(u => new { u.FullName, u.Email, u.Phone, Role = u.Role.ToString(), u.IsEmailVerified, u.CreatedAt })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Account not found.");

        return new Dictionary<string, object?>
        {
            ["exportedAt"] = DateTime.UtcNow,
            ["account"] = account,
            ["tenantProfile"] = await _context.TenantProfiles.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new { x.NidNumber, x.FatherOrMotherName, x.PermanentAddress, x.EmergencyContactName, x.EmergencyContactPhone, x.OccupationOrInstitution, x.DateOfBirth, x.VerificationStatus })
                .FirstOrDefaultAsync(ct),
            ["ownerVerification"] = await _context.OwnerKycDocuments.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new { x.BusinessName, x.NidNumber, x.VerificationStatus }).FirstOrDefaultAsync(ct),
            ["listings"] = await _context.Properties.AsNoTracking().Where(x => x.OwnerId == userId && !x.IsDeleted)
                .Select(x => new { x.Title, x.Description, x.Address, x.Area, x.City, x.BaseRent, x.CreatedAt }).ToListAsync(ct),
            ["bookings"] = await _context.Bookings.AsNoTracking().Where(x => x.SeekerId == userId)
                .Select(x => new { Property = x.Property.Title, Status = x.Status.ToString(), x.CreatedAt }).ToListAsync(ct),
            ["occupancyHistory"] = await _context.TenantOccupancyHistories.AsNoTracking().Where(x => x.TenantUserId == userId)
                .Select(x => new { Property = x.Property.Title, x.MonthlyRent, x.MoveInDate, x.MoveOutDate, x.Status }).ToListAsync(ct),
            ["messagesSent"] = await _context.ChatMessages.AsNoTracking().Where(x => x.SenderId == userId)
                .OrderBy(x => x.SentAt).Select(x => new { x.Body, x.SentAt }).ToListAsync(ct),
            ["reviews"] = await _context.PropertyReviews.AsNoTracking().Where(x => x.ReviewerId == userId)
                .Select(x => new { Property = x.Property.Title, x.Rating, x.Comment, x.CreatedAt }).ToListAsync(ct),
            ["favorites"] = await _context.Favorites.AsNoTracking().Where(x => x.UserId == userId && !x.IsDeleted)
                .Select(x => x.Property.Title).ToListAsync(ct),
            ["savedSearches"] = await _context.SavedSearches.AsNoTracking().Where(x => x.UserId == userId && !x.IsDeleted)
                .Select(x => new { x.Label, x.City, x.Area, x.MaxRent }).ToListAsync(ct),
            ["safetyProfile"] = await _context.SafetyProfiles.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new { x.TrustedContact1Name, x.TrustedContact1Phone, x.TrustedContact1Email, x.TrustedContact2Name, x.TrustedContact2Phone, x.TrustedContact2Email })
                .FirstOrDefaultAsync(ct),
            ["safetyAlerts"] = await _context.SosAlerts.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new { x.TriggeredVia, x.Message, x.Latitude, x.Longitude, x.CreatedAt }).ToListAsync(ct),
            ["roommateProfile"] = await _context.RoommateProfiles.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new { x.Gender, x.SleepSchedule, x.FoodHabit, x.Smokes, x.AcceptsSmoker, x.StudyHabit, x.Cleanliness, x.PreferredArea, x.MaxBudget, x.Bio })
                .FirstOrDefaultAsync(ct),
            ["questions"] = await _context.NeighborhoodQuestions.AsNoTracking().Where(x => x.AuthorId == userId && !x.IsDeleted)
                .Select(x => new { x.Area, x.Body, x.CreatedAt }).ToListAsync(ct),
            ["answers"] = await _context.NeighborhoodAnswers.AsNoTracking().Where(x => x.AuthorId == userId && !x.IsDeleted)
                .Select(x => new { x.Body, x.CreatedAt }).ToListAsync(ct),
            ["visits"] = await _context.VisitSlots.AsNoTracking().Where(x => x.BookedByUserId == userId)
                .Select(x => new { x.StartsAt, x.DurationMinutes, x.Status }).ToListAsync(ct)
        };
    }

    public async Task DeleteAccountAsync(Guid userId, string password, CancellationToken ct = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("Account not found.");
        if (user.Role is UserRole.SuperAdmin or UserRole.Police)
            throw new ValidationException("Administrator and police accounts cannot be deleted from here.");
        if (!AuthService.VerifyPassword(password ?? string.Empty, user.PasswordHash))
            throw new ValidationException("The password is not correct.");

        var livesSomewhere = await Tenancies.ActiveBookings(_context).AnyAsync(b => b.SeekerId == userId, ct)
                             || await Tenancies.ActiveHistories(_context).AnyAsync(h => h.TenantUserId == userId, ct);
        if (livesSomewhere)
            throw new ValidationException("You have an active tenancy. Please complete your move-out before deleting the account.");

        var hasTenants = user.Role == UserRole.Owner &&
            (await Tenancies.ActiveBookings(_context).AnyAsync(b => b.Property.OwnerId == userId, ct)
             || await Tenancies.ActiveHistories(_context).AnyAsync(h => h.Property.OwnerId == userId, ct));
        if (hasTenants)
            throw new ValidationException("Tenants still live in your property. Please complete their move-out before deleting the account.");

        if (await _context.SecurityDepositRecords.AnyAsync(d => (d.TenantId == userId || d.OwnerId == userId) && d.Status != "Refunded" && d.Status != "ResolvedByAdmin" && !d.IsDeleted, ct))
            throw new ValidationException("A security deposit is still open. Please settle it before deleting the account.");

        await using var transaction = await _context.Database.BeginTransactionAsync(ct);
        var now = DateTime.UtcNow;

        // Purely personal data goes completely.
        await _context.Favorites.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.SavedSearches.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.Notifications.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.NotificationPreferences.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.SafetyCheckIns.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.SosAlerts.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.SafetyProfiles.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.PushSubscriptions.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.RoommateRequests.Where(x => x.FromUserId == userId || x.ToUserId == userId).ExecuteDeleteAsync(ct);
        await _context.RoommateProfiles.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.SignInRecords.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.EmailOtpRecords.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);

        await _context.ListingReports.Where(x => x.ReporterId == userId).ExecuteDeleteAsync(ct);
        await _context.TenancyInvites.Where(x => x.TenantUserId == userId).ExecuteDeleteAsync(ct);

        await _context.HomeRequests.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.HomeOffers.Where(x => x.OwnerId == userId).ExecuteDeleteAsync(ct);
        await _context.VacancyWaits.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.FamilyLinks.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.MovePlans.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.MoveInterests.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.HomeGroups.Where(x => x.CreatorId == userId).ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "Closed"), ct);
        await _context.HomeGroupMembers.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.SeatSwaps.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.VisitBuddyRequests.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.TenantCards.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.HomeRealities.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
        await _context.MovePosts.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);

        // Posts others may rely on stay, without the name.
        await _context.MessMembers.Where(x => x.UserId == userId)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.UserId, (Guid?)null).SetProperty(x => x.Name, "Former member"), ct);
        await _context.VisitSlots.Where(x => x.BookedByUserId == userId && x.Status == "Booked" && x.StartsAt > now)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "Open").SetProperty(x => x.BookedByUserId, (Guid?)null), ct);
        await _context.VisitSlots.Where(x => x.OwnerId == userId && x.StartsAt > now)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "Cancelled"), ct);
        await _context.Bookings.Where(b => b.SeekerId == userId && (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Approved))
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.Status, BookingStatus.Cancelled), ct);
        await _context.Properties.Where(p => p.OwnerId == userId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.IsActive, false).SetProperty(p => p.IsDeleted, true), ct);

        user.FullName = "Deleted Account";
        user.Email = $"deleted-{userId:N}@deleted.invalid";
        user.Phone = string.Empty;
        user.AvatarUrl = null;
        user.PasswordHash = AuthService.HashPassword(Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
        user.IsActive = false;
        user.IsDeleted = true;
        user.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = string.Empty,
            Action = "ACCOUNT_DELETED_BY_USER",
            TargetType = "User",
            TargetId = userId.ToString(),
            Details = "Personal data removed at the account holder's request. Tenancy, payment and identity-check records kept."
        });

        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
