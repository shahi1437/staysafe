using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class OwnerVerificationService : IOwnerVerificationService
{
    /// <summary>Stands in for the number from sign-up until the owner sends a real one.</summary>
    public const string NoNid = "NID-PENDING";

    private readonly StaySpaceDbContext _context;

    public OwnerVerificationService(StaySpaceDbContext context) => _context = context;

    public async Task<OwnerVerificationDto> GetMineAsync(Guid userId, CancellationToken ct = default) =>
        Map(await _context.OwnerKycDocuments.AsNoTracking().FirstOrDefaultAsync(k => k.UserId == userId, ct));

    public async Task<OwnerVerificationDto> SubmitNidAsync(Guid userId, SubmitOwnerNidDto dto, CancellationToken ct = default)
    {
        var user = await _context.Users.Include(u => u.KycDocument)
                       .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("User account not found.");
        if (user.Role != UserRole.Owner)
            throw new ValidationException("Only property owners can send an owner NID.");
        // Everyone who tries the demo shares this account, so a real NID must never end up in it.
        if (user.Email.EndsWith(DemoAccountService.EmailDomain, StringComparison.OrdinalIgnoreCase))
            throw new ValidationException("ডেমো অ্যাকাউন্টে NID জমা দেওয়া যায় না। / A NID cannot be sent from the demo account.");

        var nid = ReadNid(dto.NidNumber);
        if (nid.Length is not (10 or 13 or 17))
            throw new ValidationException("NID নম্বর ১০, ১৩ বা ১৭ সংখ্যার হবে। / A NID number has 10, 13 or 17 digits.");
        if (string.IsNullOrWhiteSpace(dto.NidFrontUrl) || string.IsNullOrWhiteSpace(dto.NidBackUrl) || dto.NidFrontUrl == dto.NidBackUrl)
            throw new ValidationException("NID-এর সামনের ও পেছনের ছবি দিন। / Add photos of the front and the back of the NID.");

        string[] photos = { dto.NidFrontUrl, dto.NidBackUrl };
        if (await _context.OwnerKycDocuments.IgnoreQueryFilters().AnyAsync(k => k.UserId != userId &&
                (photos.Contains(k.NidFrontImageUrl!) || photos.Contains(k.NidBackImageUrl!)), ct)
            || await _context.TenantDocuments.IgnoreQueryFilters().AnyAsync(d => d.UserId != userId && photos.Contains(d.FileUrl), ct))
            throw new ValidationException("This document belongs to another account.");

        var kyc = user.KycDocument;
        if (kyc == null)
        {
            kyc = new OwnerKycDocument { UserId = userId, BusinessName = $"{user.FullName}'s Properties" };
            _context.OwnerKycDocuments.Add(kyc);
        }
        kyc.NidNumber = nid;
        kyc.NidFrontImageUrl = dto.NidFrontUrl;
        kyc.NidBackImageUrl = dto.NidBackUrl;
        // New papers always need a fresh look, also when an earlier version was approved.
        kyc.VerificationStatus = "Pending";
        kyc.RejectionReason = null;
        kyc.VerifiedAt = null;
        kyc.UpdatedAt = DateTime.UtcNow;
        user.IsVerified = false;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = user.Email,
            Action = "OWNER_NID_SUBMITTED",
            TargetType = "Owner",
            TargetId = userId.ToString(),
            Details = $"Owner sent a NID ending in {nid[^4..]} for verification{(dto.Consent ? " and agreed to the privacy policy" : "")}."
        });
        await _context.SaveChangesAsync(ct);
        return Map(kyc);
    }

    /// <summary>Digits only. Bangla digits, spaces and dashes are fine to type; anything else makes the number invalid.</summary>
    private static string ReadNid(string? value)
    {
        var typed = (value ?? string.Empty).Where(c => c is not (' ' or '-')).ToArray();
        return typed.All(c => c is >= '0' and <= '9' or >= '০' and <= '৯')
            ? string.Concat(typed.Select(c => c >= '০' ? (char)(c - '০' + '0') : c))
            : string.Empty;
    }

    private static OwnerVerificationDto Map(OwnerKycDocument? kyc)
    {
        return new OwnerVerificationDto
        {
            NidNumber = kyc == null || kyc.NidNumber == NoNid ? string.Empty : kyc.NidNumber,
            NidFrontUrl = kyc?.NidFrontImageUrl,
            NidBackUrl = kyc?.NidBackImageUrl,
            Status = kyc == null || (kyc.NidFrontImageUrl == null && kyc.VerificationStatus == "Pending") ? "NotSubmitted" : kyc.VerificationStatus,
            RejectionReason = kyc?.RejectionReason
        };
    }
}
