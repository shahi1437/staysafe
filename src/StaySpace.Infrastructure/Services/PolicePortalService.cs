using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Police;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PolicePortalService : IPolicePortalService
{
    private const int MaxMatches = 25;
    private readonly StaySpaceDbContext _context;

    public PolicePortalService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<PoliceOfficerProfileDto> GetMyProfileAsync(Guid officerUserId, CancellationToken ct = default)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.PoliceProfile)
            .FirstOrDefaultAsync(u => u.Id == officerUserId && !u.IsDeleted, ct);

        if (user == null)
            throw new NotFoundException("Officer account not found.");

        var profile = user.PoliceProfile;
        if (profile == null)
        {
            return new PoliceOfficerProfileDto
            {
                Id = Guid.Empty,
                UserId = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                BadgeNumber = "UNASSIGNED",
                Rank = "Officer",
                ThanaName = "Unassigned Thana",
                District = "Dhaka",
                VerificationStatus = user.Role == UserRole.SuperAdmin ? "Verified" : "Pending",
                QueryCount = 0
            };
        }

        var queryCount = await _context.PoliceAccessLogs.CountAsync(l => l.OfficerUserId == officerUserId, ct);
        return new PoliceOfficerProfileDto
        {
            Id = profile.Id,
            UserId = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Phone = user.Phone,
            BadgeNumber = profile.BadgeNumber,
            Rank = profile.Rank,
            ThanaName = profile.ThanaName,
            District = profile.District,
            VerificationStatus = profile.VerificationStatus,
            VerifiedAt = profile.VerifiedAt,
            AdminNote = profile.AdminNote,
            QueryCount = queryCount
        };
    }

    public async Task<PoliceOfficerProfileDto> UpdateMyProfileAsync(Guid officerUserId, UpdatePoliceProfileDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users
            .Include(u => u.PoliceProfile)
            .FirstOrDefaultAsync(u => u.Id == officerUserId && !u.IsDeleted, ct);

        if (user == null)
            throw new NotFoundException("Officer account not found.");

        if (user.PoliceProfile == null)
        {
            user.PoliceProfile = new PoliceOfficerProfile
            {
                UserId = user.Id,
                BadgeNumber = dto.BadgeNumber.Trim(),
                Rank = dto.Rank.Trim(),
                ThanaName = dto.ThanaName.Trim(),
                District = dto.District.Trim(),
                VerificationStatus = "Pending"
            };
            _context.PoliceOfficerProfiles.Add(user.PoliceProfile);
        }
        else
        {
            var badgeChanged = !string.Equals(user.PoliceProfile.BadgeNumber, dto.BadgeNumber.Trim(), StringComparison.OrdinalIgnoreCase);
            user.PoliceProfile.BadgeNumber = dto.BadgeNumber.Trim();
            user.PoliceProfile.Rank = dto.Rank.Trim();
            user.PoliceProfile.ThanaName = dto.ThanaName.Trim();
            user.PoliceProfile.District = dto.District.Trim();
            if (badgeChanged)
            {
                user.PoliceProfile.VerificationStatus = "Pending";
                user.IsVerified = false;
            }
            user.PoliceProfile.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(ct);
        return await GetMyProfileAsync(officerUserId, ct);
    }

    public async Task<PoliceSearchResponseDto> SearchAsync(Guid officerUserId, PoliceSearchRequestDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.PoliceProfile)
            .FirstOrDefaultAsync(u => u.Id == officerUserId && !u.IsDeleted, ct);

        if (user == null)
            throw new NotFoundException("Officer account not found.");

        var isAdmin = user.Role == UserRole.SuperAdmin;
        var badge = user.PoliceProfile?.BadgeNumber ?? (isAdmin ? "ADMIN-AUDIT" : "UNVERIFIED");
        var thana = user.PoliceProfile?.ThanaName ?? (isAdmin ? "Headquarters" : "Unknown");

        if (!isAdmin && (user.PoliceProfile == null || user.PoliceProfile.VerificationStatus != "Verified"))
        {
            throw new ValidationException("Police officer credentials must be verified by Super Admin before executing tenant lookup queries.");
        }

        var query = (dto.SearchQuery ?? string.Empty).Trim();
        var reason = (dto.Reason ?? string.Empty).Trim();
        var caseRef = string.IsNullOrWhiteSpace(dto.CaseReferenceNumber)
            ? $"GD-{DateTime.UtcNow:yyyy}-{Random.Shared.Next(1000, 9999)}"
            : dto.CaseReferenceNumber.Trim();
        var queryType = string.IsNullOrWhiteSpace(dto.QueryType) ? "All" : dto.QueryType.Trim();

        if (query.Length < 4)
            throw new ValidationException("Search query must be at least 4 characters (NID, phone, holding no., or property name).");

        if (reason.Length < 5)
            throw new ValidationException("A mandatory law-enforcement verification reason / case justification (min 5 characters) is required for audit logging (SRS FR-12).");

        var qLower = query.ToLower();

        // 1. Search Tenant Occupancy Histories + Landlord + Documents
        var (byNid, byPhone, byPlace) = queryType switch
        {
            "NID" => (true, false, false),
            "Phone" => (false, true, false),
            "Property" => (false, false, true),
            _ => (true, true, true)
        };
        // Searched inside the database, so the whole register is never loaded into memory.
        var found = _context.TenantOccupancyHistories
            .AsNoTracking()
            .Where(h => !h.IsDeleted && (
                (byNid && (h.TenantNidNumber.ToLower().Contains(qLower)
                    || (h.TenantNidNumber == "" && h.TenantUser != null && h.TenantUser.TenantProfile != null && h.TenantUser.TenantProfile.NidNumber.ToLower().Contains(qLower))))
                || (byPhone && (h.TenantPhone.ToLower().Contains(qLower)
                    || (h.EmergencyContactPhone != null && h.EmergencyContactPhone.ToLower().Contains(qLower))
                    || h.Property.Owner.Phone.ToLower().Contains(qLower)))
                || (byPlace && (h.Property.Title.ToLower().Contains(qLower) || h.Property.Address.ToLower().Contains(qLower)
                    || (h.Property.HouseHoldingNumber != null && h.Property.HouseHoldingNumber.ToLower().Contains(qLower))
                    || h.Property.Area.ToLower().Contains(qLower) || h.Property.City.ToLower().Contains(qLower)
                    || h.TenantFullName.ToLower().Contains(qLower)))));
        var historyCount = await found.CountAsync(ct);
        var matchedHistories = await found
            .Include(h => h.Property)
                .ThenInclude(p => p.Owner)
                    .ThenInclude(o => o.KycDocument)
            .Include(h => h.TenantUser!)
                .ThenInclude(u => u.TenantProfile)
            .Include(h => h.TenantUser!)
                .ThenInclude(u => u.TenantDocuments.Where(d => !d.IsDeleted))
            .OrderByDescending(h => h.Status == "Active")
            .ThenByDescending(h => h.MoveInDate)
            .Take(MaxMatches)
            .ToListAsync(ct);

        var matches = matchedHistories.Select(h => new PoliceSearchMatchDto
        {
            SourceType = "Tenancy",
            TenantFullName = h.TenantFullName,
            TenantPhone = h.TenantPhone,
            TenantEmail = h.TenantEmail ?? h.TenantUser?.Email,
            NidNumber = !string.IsNullOrWhiteSpace(h.TenantNidNumber)
                ? h.TenantNidNumber
                : (h.TenantUser?.TenantProfile?.NidNumber ?? "Not Submitted"),
            PermanentAddress = h.PermanentAddress ?? h.TenantUser?.TenantProfile?.PermanentAddress ?? "N/A",
            EmergencyContactPhone = h.EmergencyContactPhone ?? h.TenantUser?.TenantProfile?.EmergencyContactPhone,
            VerificationStatus = h.TenantUser?.TenantProfile?.VerificationStatus ?? "Unverified",
            Documents = h.TenantUser?.TenantDocuments
                .Where(d => !d.IsDeleted)
                .Select(d => new TenantDocumentDto
                {
                    Id = d.Id,
                    DocumentType = d.DocumentType,
                    FileUrl = d.FileUrl,
                    DocumentNumber = d.DocumentNumber,
                    VerificationStatus = d.VerificationStatus,
                    AdminNote = d.AdminNote,
                    CreatedAt = d.CreatedAt
                }).ToList() ?? new(),
            PropertyId = h.PropertyId,
            PropertyTitle = h.Property?.Title,
            HouseHoldingNumber = h.Property?.HouseHoldingNumber,
            PropertyAddress = h.Property != null ? $"{h.Property.Address}, {h.Property.Area}, {h.Property.City}" : null,
            RoomNumber = h.RoomNumber,
            SeatLabel = h.SeatLabel,
            TenancyStatus = h.Status,
            MoveInDate = h.MoveInDate,
            MoveOutDate = h.MoveOutDate,
            LandlordName = h.Property?.Owner?.FullName,
            LandlordPhone = h.Property?.Owner?.Phone,
            LandlordEmail = h.Property?.Owner?.Email,
            LandlordNid = h.Property?.Owner?.KycDocument?.NidNumber
        }).ToList();

        // 2. Also search registered TenantProfiles without an explicit occupancy match (when querying NID/Phone)
        if (queryType is "All" or "NID" or "Phone")
        {
            var alreadyMatchedEmails = matches
                .Where(m => !string.IsNullOrWhiteSpace(m.TenantEmail))
                .Select(m => m.TenantEmail!.ToLower())
                .ToHashSet();

            var profileMatches = await _context.TenantProfiles
                .AsNoTracking()
                .Where(p => !p.IsDeleted && (
                    (byNid && p.NidNumber.ToLower().Contains(qLower))
                    || (byPhone && (p.User.Phone.ToLower().Contains(qLower) || p.EmergencyContactPhone.ToLower().Contains(qLower)))
                    || (byPlace && (p.User.FullName.ToLower().Contains(qLower) || p.PermanentAddress.ToLower().Contains(qLower)))))
                .OrderBy(p => p.CreatedAt)
                .Take(MaxMatches * 2)
                .Include(p => p.User)
                    .ThenInclude(u => u.TenantDocuments.Where(d => !d.IsDeleted))
                .ToListAsync(ct);

            foreach (var p in profileMatches)
            {
                if (alreadyMatchedEmails.Contains(p.User.Email.ToLower()))
                    continue;

                bool hit = (queryType == "NID" && p.NidNumber.ToLower().Contains(qLower))
                           || (queryType == "Phone" && (p.User.Phone.ToLower().Contains(qLower) || p.EmergencyContactPhone.ToLower().Contains(qLower)))
                           || (queryType == "All" && (p.NidNumber.ToLower().Contains(qLower)
                               || p.User.Phone.ToLower().Contains(qLower)
                               || p.User.FullName.ToLower().Contains(qLower)
                               || p.PermanentAddress.ToLower().Contains(qLower)));

                if (hit)
                {
                    matches.Add(new PoliceSearchMatchDto
                    {
                        SourceType = "RegisteredProfile",
                        TenantFullName = p.User.FullName,
                        TenantPhone = p.User.Phone,
                        TenantEmail = p.User.Email,
                        NidNumber = p.NidNumber,
                        PermanentAddress = p.PermanentAddress,
                        EmergencyContactPhone = p.EmergencyContactPhone,
                        VerificationStatus = p.VerificationStatus,
                        Documents = p.User.TenantDocuments.Select(d => new TenantDocumentDto
                        {
                            Id = d.Id,
                            DocumentType = d.DocumentType,
                            FileUrl = d.FileUrl,
                            DocumentNumber = d.DocumentNumber,
                            VerificationStatus = d.VerificationStatus,
                            AdminNote = d.AdminNote,
                            CreatedAt = d.CreatedAt
                        }).ToList(),
                        TenancyStatus = "ProfileOnly"
                    });
                }
            }
        }

        // A broad word such as "Dhaka" must not hand out the whole register.
        var totalMatches = Math.Max(historyCount, matches.Count);
        if (totalMatches > MaxMatches) matches = matches.Take(MaxMatches).ToList();

        // 3. Always record immutable PoliceAccessRequest + PoliceAccessLog + AuditLog
        var req = new PoliceAccessRequest
        {
            OfficerUserId = user.Id,
            CaseReferenceNumber = caseRef,
            Reason = reason,
            QueryType = queryType,
            SearchQuery = query
        };
        _context.PoliceAccessRequests.Add(req);

        var accessLog = new PoliceAccessLog
        {
            AccessRequestId = req.Id,
            OfficerUserId = user.Id,
            OfficerEmail = user.Email,
            BadgeNumber = badge,
            ThanaName = thana,
            QueryType = queryType,
            SearchQuery = query,
            Reason = $"[{caseRef}] {reason}",
            MatchedCount = matches.Count,
            AccessedAt = DateTime.UtcNow
        };
        _context.PoliceAccessLogs.Add(accessLog);

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = user.Id,
            ActorEmail = user.Email,
            Action = "POLICE_VERIFICATION_QUERY",
            TargetType = "PoliceAccessLog",
            TargetId = accessLog.Id.ToString(),
            Details = $"Badge {badge} ({thana}) queried {queryType}='{query}' [Case: {caseRef}] -> {matches.Count} matches. Reason: {reason}"
        });

        await _context.SaveChangesAsync(ct);

        return new PoliceSearchResponseDto
        {
            AccessLogId = accessLog.Id,
            CaseReferenceNumber = caseRef,
            LoggedAt = accessLog.AccessedAt,
            TotalMatches = totalMatches,
            Matches = matches
        };
    }

    public async Task<List<PoliceAccessLogDto>> GetAccessLogsAsync(Guid? officerUserId = null, CancellationToken ct = default)
    {
        var q = _context.PoliceAccessLogs
            .AsNoTracking()
            .Include(l => l.AccessRequest)
            .Where(l => !l.IsDeleted);

        if (officerUserId.HasValue)
            q = q.Where(l => l.OfficerUserId == officerUserId.Value);

        return await q
            .OrderByDescending(l => l.AccessedAt)
            .Take(100)
            .Select(l => new PoliceAccessLogDto
            {
                Id = l.Id,
                OfficerEmail = l.OfficerEmail,
                BadgeNumber = l.BadgeNumber,
                ThanaName = l.ThanaName,
                QueryType = l.QueryType,
                SearchQuery = l.SearchQuery,
                CaseReferenceNumber = l.AccessRequest.CaseReferenceNumber,
                Reason = l.Reason,
                MatchedCount = l.MatchedCount,
                AccessedAt = l.AccessedAt
            })
            .ToListAsync(ct);
    }

    public async Task<List<PoliceOfficerProfileDto>> GetAllPoliceOfficersAsync(CancellationToken ct = default)
    {
        var profiles = await _context.PoliceOfficerProfiles
            .AsNoTracking()
            .Where(p => !p.IsDeleted)
            .Include(p => p.User)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(ct);

        var logCounts = await _context.PoliceAccessLogs
            .AsNoTracking()
            .GroupBy(l => l.OfficerUserId)
            .Select(g => new { OfficerUserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.OfficerUserId, x => x.Count, ct);

        return profiles.Select(p => new PoliceOfficerProfileDto
        {
            Id = p.Id,
            UserId = p.UserId,
            FullName = p.User.FullName,
            Email = p.User.Email,
            Phone = p.User.Phone,
            BadgeNumber = p.BadgeNumber,
            Rank = p.Rank,
            ThanaName = p.ThanaName,
            District = p.District,
            VerificationStatus = p.VerificationStatus,
            VerifiedAt = p.VerifiedAt,
            AdminNote = p.AdminNote,
            QueryCount = logCounts.TryGetValue(p.UserId, out var c) ? c : 0
        }).ToList();
    }

    public async Task<PoliceOfficerProfileDto> CreatePoliceOfficerAsync(
        CreatePoliceOfficerDto dto,
        Guid adminId,
        string? adminEmail,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.FullName) || dto.FullName.Trim().Length < 2)
            throw new ValidationException("Officer full name is required.");
        if (string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains('@'))
            throw new ValidationException("A valid officer email is required.");
        if (string.IsNullOrWhiteSpace(dto.Phone) || dto.Phone.Trim().Length < 10)
            throw new ValidationException("A valid phone number is required.");
        if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 6)
            throw new ValidationException("Password must be at least 6 characters.");
        if (string.IsNullOrWhiteSpace(dto.BadgeNumber) || string.IsNullOrWhiteSpace(dto.ThanaName))
            throw new ValidationException("Police Badge / BP Number and Thana name are required.");

        var email = dto.Email.Trim().ToLower();
        if (await _context.Users.AnyAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct))
            throw new ValidationException("An account with this email already exists.");

        var status = dto.AutoVerify ? "Verified" : "Pending";
        var user = new StaySpace.Domain.Entities.Identity.ApplicationUser
        {
            FullName = dto.FullName.Trim(),
            Email = email,
            Phone = dto.Phone.Trim(),
            PasswordHash = AuthService.HashPassword(dto.Password),
            Role = UserRole.Police,
            IsActive = true,
            IsVerified = dto.AutoVerify,
            PoliceProfile = new PoliceOfficerProfile
            {
                BadgeNumber = dto.BadgeNumber.Trim(),
                Rank = string.IsNullOrWhiteSpace(dto.Rank) ? "Sub-Inspector" : dto.Rank.Trim(),
                ThanaName = dto.ThanaName.Trim(),
                District = string.IsNullOrWhiteSpace(dto.District) ? "Dhaka" : dto.District.Trim(),
                VerificationStatus = status,
                VerifiedByAdminId = dto.AutoVerify ? adminId : null,
                VerifiedAt = dto.AutoVerify ? DateTime.UtcNow : null,
                AdminNote = dto.AutoVerify ? "Provisioned and verified by Super Admin" : "Pending review"
            }
        };

        _context.Users.Add(user);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? adminId.ToString(),
            Action = "POLICE_OFFICER_PROVISIONED",
            TargetType = "PoliceOfficerProfile",
            TargetId = user.PoliceProfile.Id.ToString(),
            Details = $"Super Admin provisioned Police Officer {user.FullName} (Badge: {user.PoliceProfile.BadgeNumber}, {user.PoliceProfile.ThanaName}, Status: {status})."
        });

        await _context.SaveChangesAsync(ct);

        return new PoliceOfficerProfileDto
        {
            Id = user.PoliceProfile.Id,
            UserId = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Phone = user.Phone,
            BadgeNumber = user.PoliceProfile.BadgeNumber,
            Rank = user.PoliceProfile.Rank,
            ThanaName = user.PoliceProfile.ThanaName,
            District = user.PoliceProfile.District,
            VerificationStatus = user.PoliceProfile.VerificationStatus,
            VerifiedAt = user.PoliceProfile.VerifiedAt,
            AdminNote = user.PoliceProfile.AdminNote,
            QueryCount = 0
        };
    }

    public async Task ChangeOfficerEmailAsync(Guid profileId, string? email, Guid adminId, string? adminEmail, CancellationToken ct = default)
    {
        var profile = await _context.PoliceOfficerProfiles.Include(p => p.User).FirstOrDefaultAsync(p => p.Id == profileId, ct)
                      ?? throw new NotFoundException("Police officer profile not found.");
        var address = AdminLoginChange.CheckEmail(email);
        if (await _context.Users.AnyAsync(u => u.Id != profile.User.Id && u.Email.ToLower() == address, ct))
            throw new ValidationException("An account with this email already exists.");
        var before = profile.User.Email;
        profile.User.Email = address;
        profile.User.TokenVersion++;
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId, ActorEmail = adminEmail ?? adminId.ToString(), Action = "POLICE_EMAIL_CHANGED",
            TargetType = "PoliceOfficerProfile", TargetId = profileId.ToString(), Details = $"{before} -> {address}"
        });
        await _context.SaveChangesAsync(ct);
    }

    public async Task<bool> ModeratePoliceOfficerAsync(Guid profileId, ModerateVerificationDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default)
    {
        var profile = await _context.PoliceOfficerProfiles
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.Id == profileId && !p.IsDeleted, ct);

        if (profile == null) return false;

        var status = dto.Status.Equals("Rejected", StringComparison.OrdinalIgnoreCase) ? "Rejected" : "Verified";
        profile.VerificationStatus = status;
        profile.VerifiedByAdminId = adminId;
        profile.VerifiedAt = status == "Verified" ? DateTime.UtcNow : null;
        profile.AdminNote = dto.AdminNote;
        profile.UpdatedAt = DateTime.UtcNow;

        profile.User.IsVerified = status == "Verified";

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? adminId.ToString(),
            Action = status == "Verified" ? "POLICE_OFFICER_VERIFIED" : "POLICE_OFFICER_REJECTED",
            TargetType = "PoliceOfficerProfile",
            TargetId = profile.Id.ToString(),
            Details = $"{status} Police Officer {profile.User.FullName} (Badge: {profile.BadgeNumber}, {profile.ThanaName})."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<AdminTenantVerificationDto>> GetTenantProfilesForAdminAsync(CancellationToken ct = default)
    {
        var users = await _context.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && (u.TenantProfile != null || u.TenantDocuments.Any(d => !d.IsDeleted)))
            .Include(u => u.TenantProfile)
            .Include(u => u.TenantDocuments.Where(d => !d.IsDeleted))
            .OrderByDescending(u => u.TenantProfile != null ? u.TenantProfile.CreatedAt : u.CreatedAt)
            .ToListAsync(ct);

        return users.Select(u => new AdminTenantVerificationDto
        {
            UserId = u.Id,
            FullName = u.FullName,
            Email = u.Email,
            Phone = u.Phone,
            NidNumber = u.TenantProfile?.NidNumber ?? "Not Set",
            FatherOrMotherName = u.TenantProfile?.FatherOrMotherName ?? string.Empty,
            PermanentAddress = u.TenantProfile?.PermanentAddress ?? string.Empty,
            EmergencyContactPhone = u.TenantProfile?.EmergencyContactPhone ?? string.Empty,
            VerificationStatus = u.TenantProfile?.VerificationStatus ?? "Pending",
            AdminNote = u.TenantProfile?.AdminNote,
            Documents = u.TenantDocuments.Select(d => new TenantDocumentDto
            {
                Id = d.Id,
                DocumentType = d.DocumentType,
                FileUrl = d.FileUrl,
                DocumentNumber = d.DocumentNumber,
                VerificationStatus = d.VerificationStatus,
                AdminNote = d.AdminNote,
                CreatedAt = d.CreatedAt
            }).ToList()
        }).ToList();
    }

    public async Task<bool> ModerateTenantProfileAsync(Guid userId, ModerateVerificationDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default)
    {
        var user = await _context.Users
            .Include(u => u.TenantProfile)
            .Include(u => u.TenantDocuments.Where(d => !d.IsDeleted))
            .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct);

        if (user == null) return false;

        var status = dto.Status.Equals("Rejected", StringComparison.OrdinalIgnoreCase) ? "Rejected" : "Verified";
        var now = DateTime.UtcNow;

        if (user.TenantProfile != null)
        {
            user.TenantProfile.VerificationStatus = status;
            user.TenantProfile.VerifiedAt = status == "Verified" ? now : null;
            user.TenantProfile.AdminNote = dto.AdminNote;
            user.TenantProfile.UpdatedAt = now;
        }

        foreach (var doc in user.TenantDocuments)
        {
            doc.VerificationStatus = status;
            doc.AdminNote = dto.AdminNote;
            doc.UpdatedAt = now;
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? adminId.ToString(),
            Action = status == "Verified" ? "TENANT_NID_VERIFIED" : "TENANT_NID_REJECTED",
            TargetType = "TenantProfile",
            TargetId = user.Id.ToString(),
            Details = $"{status} NID & documents for tenant {user.FullName} ({user.Email})."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }
}
