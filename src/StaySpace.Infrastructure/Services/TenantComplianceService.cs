using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class TenantComplianceService : ITenantComplianceService
{
    private readonly StaySpaceDbContext _context;

    public TenantComplianceService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<TenantComplianceDto> GetMyComplianceAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.TenantProfile)
            .Include(u => u.TenantDocuments.Where(d => !d.IsDeleted))
            .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct);

        if (user == null)
            throw new NotFoundException("User account not found.");

        var history = await _context.TenantOccupancyHistories
            .AsNoTracking()
            .Where(h => h.TenantUserId == userId && !h.IsDeleted)
            .Include(h => h.Property)
            .OrderByDescending(h => h.MoveInDate)
            .ToListAsync(ct);

        var p = user.TenantProfile;
        return new TenantComplianceDto
        {
            Profile = new TenantProfileDto
            {
                Id = p?.Id,
                UserId = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                NidNumber = p?.NidNumber ?? string.Empty,
                FatherOrMotherName = p?.FatherOrMotherName ?? string.Empty,
                PermanentAddress = p?.PermanentAddress ?? string.Empty,
                EmergencyContactName = p?.EmergencyContactName ?? string.Empty,
                EmergencyContactPhone = p?.EmergencyContactPhone ?? string.Empty,
                OccupationOrInstitution = p?.OccupationOrInstitution ?? string.Empty,
                DateOfBirth = p?.DateOfBirth,
                VerificationStatus = p?.VerificationStatus ?? "Unverified",
                AdminNote = p?.AdminNote,
                VerifiedAt = p?.VerifiedAt
            },
            Documents = user.TenantDocuments
                .OrderByDescending(d => d.CreatedAt)
                .Select(d => new TenantDocumentDto
                {
                    Id = d.Id,
                    DocumentType = d.DocumentType,
                    FileUrl = d.FileUrl,
                    DocumentNumber = d.DocumentNumber,
                    VerificationStatus = d.VerificationStatus,
                    AdminNote = d.AdminNote,
                    CreatedAt = d.CreatedAt
                })
                .ToList(),
            ResidencyHistory = history.Select(h => MapHistoryToDto(h, p?.VerificationStatus ?? "Unverified")).ToList()
        };
    }

    public async Task<TenantProfileDto> UpsertMyProfileAsync(Guid userId, UpsertTenantProfileDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users
            .Include(u => u.TenantProfile)
            .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct);

        if (user == null)
            throw new NotFoundException("User account not found.");

        var nid = dto.NidNumber.Trim();
        if (nid.Length < 10)
            throw new ValidationException("Please enter a valid Bangladesh NID number (10, 13, or 17 digits).");

        var now = DateTime.UtcNow;
        if (user.TenantProfile == null)
        {
            user.TenantProfile = new TenantProfile
            {
                UserId = user.Id,
                NidNumber = nid,
                FatherOrMotherName = dto.FatherOrMotherName.Trim(),
                PermanentAddress = dto.PermanentAddress.Trim(),
                EmergencyContactName = dto.EmergencyContactName.Trim(),
                EmergencyContactPhone = dto.EmergencyContactPhone.Trim(),
                OccupationOrInstitution = dto.OccupationOrInstitution.Trim(),
                DateOfBirth = dto.DateOfBirth.HasValue ? DateTime.SpecifyKind(dto.DateOfBirth.Value, DateTimeKind.Utc) : null,
                VerificationStatus = "Pending"
            };
            _context.TenantProfiles.Add(user.TenantProfile);
        }
        else
        {
            var nidChanged = !string.Equals(user.TenantProfile.NidNumber, nid, StringComparison.OrdinalIgnoreCase);
            user.TenantProfile.NidNumber = nid;
            user.TenantProfile.FatherOrMotherName = dto.FatherOrMotherName.Trim();
            user.TenantProfile.PermanentAddress = dto.PermanentAddress.Trim();
            user.TenantProfile.EmergencyContactName = dto.EmergencyContactName.Trim();
            user.TenantProfile.EmergencyContactPhone = dto.EmergencyContactPhone.Trim();
            user.TenantProfile.OccupationOrInstitution = dto.OccupationOrInstitution.Trim();
            user.TenantProfile.DateOfBirth = dto.DateOfBirth.HasValue ? DateTime.SpecifyKind(dto.DateOfBirth.Value, DateTimeKind.Utc) : user.TenantProfile.DateOfBirth;
            if (nidChanged || user.TenantProfile.VerificationStatus is "Unverified" or "Rejected")
            {
                user.TenantProfile.VerificationStatus = "Pending";
                user.TenantProfile.VerifiedAt = null;
            }
            user.TenantProfile.UpdatedAt = now;
        }

        // Sync NID/Permanent address on active occupancy history rows for accurate police verification
        var activeHistories = await _context.TenantOccupancyHistories
            .Where(h => h.TenantUserId == userId && h.Status == "Active" && !h.IsDeleted)
            .ToListAsync(ct);

        foreach (var h in activeHistories)
        {
            h.TenantNidNumber = nid;
            if (!string.IsNullOrWhiteSpace(dto.PermanentAddress))
                h.PermanentAddress = dto.PermanentAddress.Trim();
            if (!string.IsNullOrWhiteSpace(dto.EmergencyContactPhone))
                h.EmergencyContactPhone = dto.EmergencyContactPhone.Trim();
            h.UpdatedAt = now;
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = user.Id,
            ActorEmail = user.Email,
            Action = "TENANT_PROFILE_UPDATED",
            TargetType = "TenantProfile",
            TargetId = user.TenantProfile.Id.ToString(),
            Details = $"Updated NID ({nid}) and emergency/permanent address details."
        });

        await _context.SaveChangesAsync(ct);

        var p = user.TenantProfile;
        return new TenantProfileDto
        {
            Id = p.Id,
            UserId = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Phone = user.Phone,
            NidNumber = p.NidNumber,
            FatherOrMotherName = p.FatherOrMotherName,
            PermanentAddress = p.PermanentAddress,
            EmergencyContactName = p.EmergencyContactName,
            EmergencyContactPhone = p.EmergencyContactPhone,
            OccupationOrInstitution = p.OccupationOrInstitution,
            DateOfBirth = p.DateOfBirth,
            VerificationStatus = p.VerificationStatus,
            AdminNote = p.AdminNote,
            VerifiedAt = p.VerifiedAt
        };
    }

    public async Task<TenantDocumentDto> AddMyDocumentAsync(Guid userId, AddTenantDocumentDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.FileUrl))
            throw new ValidationException("Document image URL is required.");

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct);
        if (user == null)
            throw new NotFoundException("User account not found.");

        var fileUrl = dto.FileUrl.Trim();
        if (await _context.TenantDocuments.IgnoreQueryFilters().AnyAsync(d => d.FileUrl == fileUrl && d.UserId != userId, ct))
            throw new ValidationException("This document belongs to another account.");

        var doc = new TenantDocument
        {
            UserId = userId,
            DocumentType = string.IsNullOrWhiteSpace(dto.DocumentType) ? "NID_Front" : dto.DocumentType.Trim(),
            FileUrl = fileUrl,
            DocumentNumber = dto.DocumentNumber?.Trim(),
            VerificationStatus = "Pending"
        };

        _context.TenantDocuments.Add(doc);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = user.Email,
            Action = "TENANT_DOCUMENT_UPLOADED",
            TargetType = "TenantDocument",
            TargetId = doc.Id.ToString(),
            Details = $"Uploaded compliance document type '{doc.DocumentType}'{(dto.Consent ? " and agreed to the privacy policy" : "")}."
        });

        await _context.SaveChangesAsync(ct);

        return new TenantDocumentDto
        {
            Id = doc.Id,
            DocumentType = doc.DocumentType,
            FileUrl = doc.FileUrl,
            DocumentNumber = doc.DocumentNumber,
            VerificationStatus = doc.VerificationStatus,
            AdminNote = doc.AdminNote,
            CreatedAt = doc.CreatedAt
        };
    }

    public async Task<bool> DeleteMyDocumentAsync(Guid userId, Guid documentId, CancellationToken ct = default)
    {
        var doc = await _context.TenantDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId && !d.IsDeleted, ct);

        if (doc == null) return false;
        doc.IsDeleted = true;
        doc.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<TenantOccupancyHistoryDto>> GetOwnerTenantsAndHistoryAsync(Guid ownerId, CancellationToken ct = default)
    {
        var histories = await _context.TenantOccupancyHistories
            .AsNoTracking()
            .Where(h => h.Property.OwnerId == ownerId && !h.IsDeleted)
            .Include(h => h.Property)
            .Include(h => h.TenantUser!)
                .ThenInclude(u => u.TenantProfile)
            .OrderByDescending(h => h.Status == "Active")
            .ThenByDescending(h => h.MoveInDate)
            .ToListAsync(ct);

        return histories
            .Select(h => MapHistoryToDto(h, h.TenantUser?.TenantProfile?.VerificationStatus ?? "Unverified"))
            .ToList();
    }

    public async Task<TenantOccupancyHistoryDto> OwnerManualCheckInAsync(Guid ownerId, OwnerCheckInTenantDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.TenantFullName) || string.IsNullOrWhiteSpace(dto.TenantPhone) || string.IsNullOrWhiteSpace(dto.TenantNidNumber))
            throw new ValidationException("Tenant full name, phone number, and NID number are required.");

        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        var property = await _context.Properties
            .Include(p => p.Owner)
            .Include(p => p.Rooms)
                .ThenInclude(r => r.Seats)
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && p.OwnerId == ownerId && !p.IsDeleted, ct);

        if (property == null)
            throw new NotFoundException("Property not found or access denied.");

        var emailClean = dto.TenantEmail?.Trim().ToLower();
        var phoneClean = dto.TenantPhone.Trim();
        // Linking gives the person bills and a tenant portal, so it waits until an administrator approved the listing.
        // Otherwise anyone could sign up as an owner and attach strangers by phone number.
        var matchedUser = !property.IsApproved ? null : await _context.Users
            .Include(u => u.TenantProfile)
            .FirstOrDefaultAsync(u => !u.IsDeleted && (u.Role == UserRole.Seeker || u.Role == UserRole.Tenant) &&
                ((!string.IsNullOrEmpty(emailClean) && u.Email.ToLower() == emailClean) || u.Phone == phoneClean), ct);

        // Somebody who booked this very home already agreed to live here. Everybody else is asked first.
        Guid? askUserId = null;
        if (matchedUser != null && !await _context.Bookings.AnyAsync(b => b.SeekerId == matchedUser.Id && b.PropertyId == property.Id && !b.IsDeleted
                && (b.Status == BookingStatus.Approved || b.Status == BookingStatus.CheckedIn || b.Status == BookingStatus.Completed), ct))
        {
            askUserId = matchedUser.Id;
            matchedUser = null;
        }

        string? roomNumber = null;
        string? seatLabel = null;
        Guid? resolvedRoomId = dto.RoomId;

        if (dto.SeatId.HasValue)
        {
            var seat = property.Rooms.SelectMany(r => r.Seats).FirstOrDefault(s => s.Id == dto.SeatId.Value);
            if (seat == null)
                throw new NotFoundException("Selected seat does not belong to this property.");
            if (seat.Status == SeatStatus.Occupied)
                throw new ValidationException($"Seat '{seat.SeatLabel}' is already occupied.");

            var room = property.Rooms.First(r => r.Id == seat.RoomId);
            resolvedRoomId = room.Id;
            roomNumber = room.RoomNumber;
            seatLabel = seat.SeatLabel;

            seat.Status = SeatStatus.Occupied;
            seat.CurrentTenantId = matchedUser?.Id;
            seat.UpdatedAt = DateTime.UtcNow;
        }
        else if (dto.RoomId.HasValue)
        {
            var room = property.Rooms.FirstOrDefault(r => r.Id == dto.RoomId.Value);
            roomNumber = room?.RoomNumber;
        }

        if (matchedUser != null && matchedUser.Role == UserRole.Seeker)
        {
            matchedUser.Role = UserRole.Tenant;
        }

        var moveInUtc = dto.MoveInDate.HasValue
            ? DateTime.SpecifyKind(dto.MoveInDate.Value, DateTimeKind.Utc)
            : DateTime.UtcNow;

        var history = new TenantOccupancyHistory
        {
            PropertyId = property.Id,
            RoomId = resolvedRoomId,
            SeatId = dto.SeatId,
            RoomNumber = roomNumber,
            SeatLabel = seatLabel,
            TenantUserId = matchedUser?.Id,
            TenantFullName = dto.TenantFullName.Trim(),
            TenantPhone = phoneClean,
            TenantEmail = emailClean,
            TenantNidNumber = dto.TenantNidNumber.Trim(),
            // Only what the owner typed. The person's own profile is private and never filled in here.
            PermanentAddress = dto.PermanentAddress?.Trim(),
            EmergencyContactPhone = dto.EmergencyContactPhone?.Trim(),
            MonthlyRent = dto.MonthlyRent > 0 ? dto.MonthlyRent : property.BaseRent,
            MoveInDate = moveInUtc,
            Status = "Active",
            Notes = dto.Notes?.Trim()
        };

        _context.TenantOccupancyHistories.Add(history);
        if (askUserId is { } invited)
        {
            _context.TenancyInvites.Add(new TenancyInvite { HistoryId = history.Id, TenantUserId = invited, OwnerId = ownerId });
            _context.Notifications.Add(new Notification
            {
                UserId = invited, Title = "আপনি কি এই বাসায় থাকেন? / Do you live here?",
                Message = Text.Clip($"{property.Owner?.FullName}: {property.Title}. সম্মতি দিলে বিল ও চুক্তি এখানে দেখবেন। / Accept to see your bills here.", 500),
                Category = "System", TargetUrl = "/portal/tenant/bookings"
            });
        }
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = property.Owner?.Email ?? ownerId.ToString(),
            Action = "OWNER_MANUAL_TENANT_CHECKIN",
            TargetType = "TenantOccupancyHistory",
            TargetId = history.Id.ToString(),
            Details = $"Owner checked in tenant '{history.TenantFullName}' (NID {history.TenantNidNumber}) at '{property.Title}' {roomNumber ?? ""} {seatLabel ?? ""}."
        });

        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        history.Property = property;
        return MapHistoryToDto(history, matchedUser?.TenantProfile?.VerificationStatus ?? "Unverified");
    }

    public async Task<bool> OwnerCheckOutTenantAsync(Guid ownerId, Guid historyId, OwnerCheckOutDto dto, CancellationToken ct = default)
    {
        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        var history = await _context.TenantOccupancyHistories
            .Include(h => h.Property)
                .ThenInclude(p => p.Owner)
            .FirstOrDefaultAsync(h => h.Id == historyId && h.Property.OwnerId == ownerId && !h.IsDeleted, ct);

        if (history == null) return false;
        if (history.Status == "CheckedOut")
            throw new ValidationException("Tenant has already been checked out.");

        var moveOutUtc = dto.MoveOutDate.HasValue
            ? DateTime.SpecifyKind(dto.MoveOutDate.Value, DateTimeKind.Utc)
            : DateTime.UtcNow;

        history.Status = "CheckedOut";
        history.MoveOutDate = moveOutUtc;
        if (!string.IsNullOrWhiteSpace(dto.Notes))
            history.Notes = string.IsNullOrWhiteSpace(history.Notes) ? dto.Notes.Trim() : $"{history.Notes} | Move-out: {dto.Notes.Trim()}";
        history.UpdatedAt = DateTime.UtcNow;

        if (history.SeatId.HasValue)
        {
            var seat = await _context.Seats.FirstOrDefaultAsync(s => s.Id == history.SeatId.Value, ct);
            if (seat != null && seat.Status == SeatStatus.Occupied && seat.CurrentTenantId == history.TenantUserId)
            {
                seat.Status = SeatStatus.Available;
                seat.CurrentTenantId = null;
                seat.UpdatedAt = DateTime.UtcNow;
            }
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = history.Property.Owner?.Email ?? ownerId.ToString(),
            Action = "OWNER_TENANT_CHECKOUT",
            TargetType = "TenantOccupancyHistory",
            TargetId = history.Id.ToString(),
            Details = $"Checked out tenant '{history.TenantFullName}' from '{history.Property.Title}'."
        });

        if (history.TenantUserId.HasValue)
        {
            await Tenancies.EndAsync(_context, history.TenantUserId.Value, history.PropertyId, history.SeatId, moveOutUtc, ct);

            var openNotices = await _context.VacateNotices
                .Where(v => v.TenantId == history.TenantUserId.Value &&
                            v.PropertyId == history.PropertyId &&
                            !v.IsDeleted &&
                            (v.Status == "PendingReview" || v.Status == "Acknowledged" || v.Status == "AdListed"))
                .ToListAsync(ct);

            foreach (var notice in openNotices)
            {
                notice.Status = "Completed";
                notice.CompletedAt = moveOutUtc;
                notice.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return true;
    }

    private static TenantOccupancyHistoryDto MapHistoryToDto(TenantOccupancyHistory h, string verificationStatus)
    {
        return new TenantOccupancyHistoryDto
        {
            Id = h.Id,
            PropertyId = h.PropertyId,
            PropertyTitle = h.Property?.Title ?? "Property",
            PropertyAddress = h.Property?.Address ?? string.Empty,
            PropertyArea = h.Property?.Area ?? string.Empty,
            PropertyCity = h.Property?.City ?? string.Empty,
            HouseHoldingNumber = h.Property?.HouseHoldingNumber,
            RoomId = h.RoomId,
            SeatId = h.SeatId,
            RoomNumber = h.RoomNumber,
            SeatLabel = h.SeatLabel,
            TenantUserId = h.TenantUserId,
            TenantFullName = h.TenantFullName,
            TenantPhone = h.TenantPhone,
            TenantEmail = h.TenantEmail,
            TenantNidNumber = h.TenantNidNumber,
            PermanentAddress = h.PermanentAddress,
            EmergencyContactPhone = h.EmergencyContactPhone,
            TenantVerificationStatus = verificationStatus,
            MonthlyRent = h.MonthlyRent,
            MoveInDate = h.MoveInDate,
            MoveOutDate = h.MoveOutDate,
            Status = h.Status,
            Notes = h.Notes
        };
    }
}
