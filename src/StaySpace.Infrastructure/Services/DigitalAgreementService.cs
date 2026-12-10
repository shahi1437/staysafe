using System.Net;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using QRCoder;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Trust.DTOs;
using StaySpace.Application.Features.Trust.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Trust;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class DigitalAgreementService : IDigitalAgreementService
{
    private const int OtpValidityMinutes = 10;
    private const int OtpResendCooldownSeconds = 60;
    private const int OtpMaxAttempts = 5;

    private readonly StaySpaceDbContext _context;
    private readonly IConfiguration _config;

    static DigitalAgreementService()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public DigitalAgreementService(StaySpaceDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    public async Task<DigitalAgreementDto> CreateAgreementAsync(Guid ownerId, CreateDigitalAgreementDto dto, CancellationToken ct = default)
    {
        ValidateAgreementTerms(dto.MonthlyRent, dto.SecurityDeposit, dto.StartDate, dto.EndDate, dto.TermsAndConditions);

        var property = await _context.Properties
            .Include(p => p.Owner)
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct);
        if (property == null)
            throw new NotFoundException("Property not found.");
        if (property.OwnerId != ownerId)
            throw new UnauthorizedAccessException("Only the owning landlord can create a rental agreement for this property.");

        Guid tenantId;
        if (dto.TenantId.HasValue && dto.TenantId.Value != Guid.Empty)
        {
            tenantId = dto.TenantId.Value;
        }
        else if (!string.IsNullOrWhiteSpace(dto.TenantEmail))
        {
            var emailNorm = dto.TenantEmail.Trim().ToLowerInvariant();
            var matchedTenant = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Email.ToLower() == emailNorm && !u.IsDeleted, ct);
            if (matchedTenant == null)
                throw new ValidationException("No registered tenant account found for that email address.");
            tenantId = matchedTenant.Id;
        }
        else
        {
            throw new ValidationException("Either TenantId or TenantEmail is required.");
        }

        if (tenantId == ownerId)
            throw new ValidationException("Owner cannot create a rental agreement with themselves as tenant.");

        var tenant = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == tenantId && !u.IsDeleted, ct);
        if (tenant == null)
            throw new NotFoundException("Tenant user not found.");

        if (dto.BookingId.HasValue)
        {
            var bookingExists = await _context.Bookings
                .AsNoTracking()
                .AnyAsync(b => b.Id == dto.BookingId.Value && b.PropertyId == dto.PropertyId && b.SeekerId == tenantId && !b.IsDeleted, ct);
            if (!bookingExists)
                throw new ValidationException("Referenced booking does not belong to this property and tenant.");
        }

        var now = DateTime.UtcNow;
        var agreementNumber = $"SS-AGR-{now:yyyyMMdd}-{RandomHex(4)}";
        var qrCode = GenerateSecureQrCode();
        var terms = dto.TermsAndConditions.Trim();
        var ownerResp = string.IsNullOrWhiteSpace(dto.OwnerResponsibilities) ? null : dto.OwnerResponsibilities.Trim();
        var tenantResp = string.IsNullOrWhiteSpace(dto.TenantResponsibilities) ? null : dto.TenantResponsibilities.Trim();
        var startUtc = DateTime.SpecifyKind(dto.StartDate.Date, DateTimeKind.Utc);
        var endUtc = DateTime.SpecifyKind(dto.EndDate.Date, DateTimeKind.Utc);

        var docHash = ComputeDocumentHash(agreementNumber, 1, dto.PropertyId, ownerId, tenantId, dto.MonthlyRent, dto.SecurityDeposit, startUtc, endUtc, terms, ownerResp, tenantResp);

        var agreement = new RentalAgreement
        {
            BookingId = dto.BookingId,
            PropertyId = dto.PropertyId,
            OwnerId = ownerId,
            TenantId = tenantId,
            AgreementNumber = agreementNumber,
            MonthlyRent = dto.MonthlyRent,
            SecurityDeposit = dto.SecurityDeposit,
            StartDate = startUtc,
            EndDate = endUtc,
            TermsAndConditions = terms,
            OwnerResponsibilities = ownerResp,
            TenantResponsibilities = tenantResp,
            Status = dto.SendForSignatureImmediately ? "PendingSignature" : "Draft",
            VersionNumber = 1,
            DocumentHash = docHash,
            QrVerificationCode = qrCode,
            IsSignedByOwner = false,
            IsSignedByTenant = false,
            IsSigned = false,
            UpdatedAt = now
        };

        _context.RentalAgreements.Add(agreement);
        _context.AgreementVersions.Add(new AgreementVersion
        {
            RentalAgreementId = agreement.Id,
            VersionNumber = 1,
            MonthlyRent = agreement.MonthlyRent,
            SecurityDeposit = agreement.SecurityDeposit,
            StartDate = agreement.StartDate,
            EndDate = agreement.EndDate,
            TermsAndConditions = agreement.TermsAndConditions,
            OwnerResponsibilities = agreement.OwnerResponsibilities,
            TenantResponsibilities = agreement.TenantResponsibilities,
            DocumentHash = docHash,
            ChangedByUserId = ownerId,
            ChangeSummary = "Initial agreement created"
        });

        _context.Notifications.Add(new Notification
        {
            UserId = tenantId,
            Title = "New Digital Rental Agreement",
            Message = $"Agreement {agreementNumber} for '{property.Title}' (BDT {dto.MonthlyRent:N0}/mo) is ready for your review.",
            Category = "Agreement",
            TargetUrl = "/portal/tenant/agreements",
            IsRead = false
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = property.Owner.Email,
            Action = "AGREEMENT_CREATED",
            TargetType = "RentalAgreement",
            TargetId = agreement.Id.ToString(),
            Details = $"Created agreement {agreementNumber} v1 ({agreement.Status}) for property '{property.Title}'."
        });

        await _context.SaveChangesAsync(ct);
        return (await GetAgreementByIdAsync(agreement.Id, ownerId, false, ct))!;
    }

    public async Task<DigitalAgreementDto?> UpdateDraftAgreementAsync(
        Guid ownerId,
        Guid agreementId,
        UpdateDigitalAgreementDto dto,
        CancellationToken ct = default)
    {
        ValidateAgreementTerms(dto.MonthlyRent, dto.SecurityDeposit, dto.StartDate, dto.EndDate, dto.TermsAndConditions);

        var agreement = await _context.RentalAgreements
            .Include(a => a.Owner)
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);
        if (agreement == null) return null;
        if (agreement.OwnerId != ownerId)
            throw new UnauthorizedAccessException("Only the owning landlord can edit this rental agreement.");
        if (agreement.IsSigned || agreement.Status is "FullySigned" or "Active" or "Cancelled" or "Expired")
            throw new ValidationException("Cannot edit an agreement that is already signed, active, expired, or cancelled.");

        var now = DateTime.UtcNow;
        var nextVersion = agreement.VersionNumber + 1;
        var terms = dto.TermsAndConditions.Trim();
        var ownerResp = string.IsNullOrWhiteSpace(dto.OwnerResponsibilities) ? null : dto.OwnerResponsibilities.Trim();
        var tenantResp = string.IsNullOrWhiteSpace(dto.TenantResponsibilities) ? null : dto.TenantResponsibilities.Trim();
        var startUtc = DateTime.SpecifyKind(dto.StartDate.Date, DateTimeKind.Utc);
        var endUtc = DateTime.SpecifyKind(dto.EndDate.Date, DateTimeKind.Utc);

        var newHash = ComputeDocumentHash(
            agreement.AgreementNumber,
            nextVersion,
            agreement.PropertyId ?? Guid.Empty,
            agreement.OwnerId,
            agreement.TenantId,
            dto.MonthlyRent,
            dto.SecurityDeposit,
            startUtc,
            endUtc,
            terms,
            ownerResp,
            tenantResp);

        agreement.MonthlyRent = dto.MonthlyRent;
        agreement.SecurityDeposit = dto.SecurityDeposit;
        agreement.StartDate = startUtc;
        agreement.EndDate = endUtc;
        agreement.TermsAndConditions = terms;
        agreement.OwnerResponsibilities = ownerResp;
        agreement.TenantResponsibilities = tenantResp;
        agreement.VersionNumber = nextVersion;
        agreement.DocumentHash = newHash;

        // Any edit invalidates partial signatures so both parties sign the exact same version
        agreement.IsSignedByOwner = false;
        agreement.OwnerSignedAt = null;
        agreement.OwnerSignedIp = null;
        agreement.IsSignedByTenant = false;
        agreement.TenantSignedAt = null;
        agreement.TenantSignedIp = null;
        agreement.IsSigned = false;
        agreement.SignedAt = null;
        agreement.Status = dto.SendForSignature ? "PendingSignature" : "Draft";
        agreement.UpdatedAt = now;

        _context.AgreementVersions.Add(new AgreementVersion
        {
            RentalAgreementId = agreement.Id,
            VersionNumber = nextVersion,
            MonthlyRent = agreement.MonthlyRent,
            SecurityDeposit = agreement.SecurityDeposit,
            StartDate = agreement.StartDate,
            EndDate = agreement.EndDate,
            TermsAndConditions = agreement.TermsAndConditions,
            OwnerResponsibilities = agreement.OwnerResponsibilities,
            TenantResponsibilities = agreement.TenantResponsibilities,
            DocumentHash = newHash,
            ChangedByUserId = ownerId,
            ChangeSummary = string.IsNullOrWhiteSpace(dto.ChangeSummary) ? $"Updated to version {nextVersion}" : dto.ChangeSummary.Trim()
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = agreement.Owner.Email,
            Action = "AGREEMENT_VERSION_UPDATED",
            TargetType = "RentalAgreement",
            TargetId = agreement.Id.ToString(),
            Details = $"Updated {agreement.AgreementNumber} to v{nextVersion} (hash {newHash[..12]}...)."
        });

        await _context.SaveChangesAsync(ct);
        return await GetAgreementByIdAsync(agreement.Id, ownerId, false, ct);
    }

    public async Task<List<DigitalAgreementDto>> GetMyAgreementsAsync(Guid userId, CancellationToken ct = default)
    {
        var list = await _context.RentalAgreements
            .AsNoTracking()
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .Where(a => !a.IsDeleted && (a.OwnerId == userId || a.TenantId == userId))
            .OrderByDescending(a => a.CreatedAt)
            .Take(50)
            .ToListAsync(ct);

        return list.Select(a => MapDto(a, new List<AgreementVersion>())).ToList();
    }

    public async Task<DigitalAgreementDto?> GetAgreementByIdAsync(Guid agreementId, Guid callerId, bool isAdmin, CancellationToken ct = default)
    {
        var agreement = await _context.RentalAgreements
            .AsNoTracking()
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);

        if (agreement == null) return null;
        if (!isAdmin && agreement.OwnerId != callerId && agreement.TenantId != callerId)
            throw new UnauthorizedAccessException("You do not have permission to view this rental agreement.");

        var versions = await _context.AgreementVersions
            .AsNoTracking()
            .Where(v => v.RentalAgreementId == agreementId && !v.IsDeleted)
            .OrderByDescending(v => v.VersionNumber)
            .ToListAsync(ct);

        return MapDto(agreement, versions);
    }

    public async Task<byte[]?> GenerateQrCodePngAsync(Guid agreementId, Guid callerId, bool isAdmin, string publicVerifyBaseUrl, CancellationToken ct = default)
    {
        var agreement = await GetAgreementByIdAsync(agreementId, callerId, isAdmin, ct);
        if (agreement == null) return null;

        var verifyUrl = $"{publicVerifyBaseUrl.TrimEnd('/')}/agreements/verify/{Uri.EscapeDataString(agreement.QrVerificationCode)}";
        using var qrGen = new QRCodeGenerator();
        using var qrData = qrGen.CreateQrCode(verifyUrl, QRCodeGenerator.ECCLevel.M);
        using var pngQr = new PngByteQRCode(qrData);
        return pngQr.GetGraphic(8);
    }

    public async Task<byte[]?> GenerateAgreementPdfAsync(Guid agreementId, Guid callerId, bool isAdmin, string publicVerifyBaseUrl, CancellationToken ct = default)
    {
        var dto = await GetAgreementByIdAsync(agreementId, callerId, isAdmin, ct);
        if (dto == null) return null;

        var qrPng = await GenerateQrCodePngAsync(agreementId, callerId, isAdmin, publicVerifyBaseUrl, ct);

        var pdfBytes = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(36);
                page.DefaultTextStyle(x => x.FontSize(10).FontColor(Colors.Grey.Darken4));

                page.Header().Row(row =>
                {
                    row.RelativeItem().Column(col =>
                    {
                        col.Item().Text("STAYSPACE BD — DIGITAL RENTAL AGREEMENT").Bold().FontSize(15).FontColor(Colors.Teal.Darken3);
                        col.Item().Text($"Agreement No: {dto.AgreementNumber}   |   Version: v{dto.VersionNumber}   |   Status: {dto.Status}")
                            .FontSize(9).FontColor(Colors.Grey.Darken1);
                    });
                    if (qrPng != null)
                    {
                        row.ConstantItem(64).Image(qrPng);
                    }
                });

                page.Content().PaddingVertical(14).Column(col =>
                {
                    col.Spacing(10);

                    col.Item().Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Row(row =>
                    {
                        row.RelativeItem().Column(c =>
                        {
                            c.Item().Text("LANDLORD (OWNER)").Bold().FontSize(9).FontColor(Colors.Teal.Darken2);
                            c.Item().Text(dto.OwnerName).Bold();
                            c.Item().Text(dto.OwnerEmail).FontSize(9);
                            c.Item().Text(dto.IsSignedByOwner ? $"Signed (OTP): {dto.OwnerSignedAt:yyyy-MM-dd HH:mm} UTC" : "Signature: Pending")
                                .FontSize(8).FontColor(dto.IsSignedByOwner ? Colors.Green.Darken2 : Colors.Orange.Darken2);
                        });
                        row.RelativeItem().Column(c =>
                        {
                            c.Item().Text("TENANT").Bold().FontSize(9).FontColor(Colors.Teal.Darken2);
                            c.Item().Text(dto.TenantName).Bold();
                            c.Item().Text(dto.TenantEmail).FontSize(9);
                            c.Item().Text(dto.IsSignedByTenant ? $"Signed (OTP): {dto.TenantSignedAt:yyyy-MM-dd HH:mm} UTC" : "Signature: Pending")
                                .FontSize(8).FontColor(dto.IsSignedByTenant ? Colors.Green.Darken2 : Colors.Orange.Darken2);
                        });
                    });

                    col.Item().Background(Colors.Grey.Lighten4).Padding(10).Column(c =>
                    {
                        c.Item().Text("PROPERTY & FINANCIAL TERMS").Bold().FontSize(10).FontColor(Colors.Teal.Darken3);
                        c.Item().Text($"Property: {dto.PropertyTitle} ({dto.PropertyArea}, {dto.PropertyCity})");
                        c.Item().Text($"Monthly Rent: BDT {dto.MonthlyRent:N2}   |   Security Deposit: BDT {dto.SecurityDeposit:N2}");
                        c.Item().Text($"Lease Term: {dto.StartDate:yyyy-MM-dd} to {dto.EndDate:yyyy-MM-dd}");
                    });

                    col.Item().Column(c =>
                    {
                        c.Item().Text("TERMS & CONDITIONS").Bold().FontSize(10).FontColor(Colors.Teal.Darken3);
                        c.Item().Text(dto.TermsAndConditions ?? "Standard StaySpace BD residential tenancy terms apply.");
                    });

                    if (!string.IsNullOrWhiteSpace(dto.OwnerResponsibilities))
                    {
                        col.Item().Column(c =>
                        {
                            c.Item().Text("OWNER RESPONSIBILITIES").Bold().FontSize(10).FontColor(Colors.Teal.Darken3);
                            c.Item().Text(dto.OwnerResponsibilities);
                        });
                    }

                    if (!string.IsNullOrWhiteSpace(dto.TenantResponsibilities))
                    {
                        col.Item().Column(c =>
                        {
                            c.Item().Text("TENANT RESPONSIBILITIES").Bold().FontSize(10).FontColor(Colors.Teal.Darken3);
                            c.Item().Text(dto.TenantResponsibilities);
                        });
                    }

                    col.Item().PaddingTop(8).BorderTop(1).BorderColor(Colors.Grey.Lighten2).Column(c =>
                    {
                        c.Item().Text($"Document SHA-256 Hash: {dto.DocumentHash}").FontSize(8).FontColor(Colors.Grey.Darken1);
                        c.Item().Text($"QR Verification Code: {dto.QrVerificationCode}").FontSize(8).FontColor(Colors.Grey.Darken1);
                        c.Item().Text(dto.LegalDisclaimer).FontSize(7.5f).Italic().FontColor(Colors.Grey.Darken1);
                    });
                });

                page.Footer().AlignCenter().Text(x =>
                {
                    x.Span("StaySpace BD Digital Rental Agreement · Verify authenticity via QR code · Page ");
                    x.CurrentPageNumber();
                });
            });
        }).GeneratePdf();

        return pdfBytes;
    }

    public async Task<PublicAgreementVerificationDto?> VerifyAgreementByQrCodeAsync(string qrCode, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(qrCode) || qrCode.Length > 64)
            return null;

        var code = qrCode.Trim();
        var agreement = await _context.RentalAgreements
            .AsNoTracking()
            .Include(a => a.Property)
            .FirstOrDefaultAsync(a => a.QrVerificationCode == code && !a.IsDeleted, ct);

        if (agreement == null) return null;

        var now = DateTime.UtcNow;
        var effectiveStatus = agreement.Status;
        if (effectiveStatus is "Active" or "FullySigned" && agreement.EndDate < now)
            effectiveStatus = "Expired";

        // Strictly sanitized public DTO — NEVER reveals phone, email, NID, private address, or signature IPs
        return new PublicAgreementVerificationDto
        {
            IsAuthentic = agreement.RevokedAt == null && effectiveStatus != "Cancelled",
            AgreementNumber = agreement.AgreementNumber,
            Status = effectiveStatus,
            VersionNumber = agreement.VersionNumber,
            DocumentHash = agreement.DocumentHash ?? string.Empty,
            IsRevoked = agreement.RevokedAt.HasValue || effectiveStatus == "Cancelled",
            RevokedAt = agreement.RevokedAt,
            IssuedAt = agreement.CreatedAt,
            StartDate = agreement.StartDate,
            EndDate = agreement.EndDate,
            IsFullySigned = agreement.IsSigned,
            SignedAt = agreement.SignedAt,
            PropertyTitle = agreement.Property?.Title,
            PropertyArea = agreement.Property != null ? $"{agreement.Property.Area}, {agreement.Property.City}" : null
        };
    }

    public async Task<RequestAgreementOtpResponseDto> RequestSigningOtpAsync(Guid agreementId, Guid userId, string? clientIp, CancellationToken ct = default)
    {
        var agreement = await _context.RentalAgreements
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);

        if (agreement == null)
            throw new NotFoundException("Rental agreement not found.");

        string signerRole;
        string recipientEmail;
        if (agreement.OwnerId == userId)
        {
            signerRole = "Owner";
            recipientEmail = agreement.Owner.Email;
            if (agreement.IsSignedByOwner)
                throw new ValidationException("You have already signed this version of the agreement.");
        }
        else if (agreement.TenantId == userId)
        {
            signerRole = "Tenant";
            recipientEmail = agreement.Tenant.Email;
            if (agreement.IsSignedByTenant)
                throw new ValidationException("You have already signed this version of the agreement.");
        }
        else
        {
            throw new UnauthorizedAccessException("Only the named Owner or Tenant may sign this agreement.");
        }

        if (agreement.Status is "Cancelled" or "Expired" || agreement.RevokedAt.HasValue)
            throw new ValidationException("Cannot sign a cancelled, revoked, or expired agreement.");

        var now = DateTime.UtcNow;

        // Enforce 60-second resend cooldown
        var recentOtp = await _context.AgreementOtpChallenges
            .AsNoTracking()
            .Where(o => o.RentalAgreementId == agreementId && o.UserId == userId && !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (recentOtp != null && (now - recentOtp.CreatedAt).TotalSeconds < OtpResendCooldownSeconds)
        {
            var waitSec = (int)Math.Ceiling(OtpResendCooldownSeconds - (now - recentOtp.CreatedAt).TotalSeconds);
            throw new ValidationException($"Please wait {waitSec} second(s) before requesting a new signing OTP.");
        }

        // Generate cryptographically random 6-digit OTP; persist ONLY SHA-256 hash
        var otpCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var otpHash = ComputeSha256Hex($"{agreement.Id}:{userId}:{agreement.VersionNumber}:{otpCode}");
        var expiresAt = now.AddMinutes(OtpValidityMinutes);

        var (deliveryStatus, deliveryDetail) = await TrySendOtpEmailAsync(recipientEmail, agreement.AgreementNumber, agreement.VersionNumber, otpCode);

        var envName = _config["ASPNETCORE_ENVIRONMENT"] ?? Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Production";
        bool isTestingEnv = envName.Equals("Testing", StringComparison.OrdinalIgnoreCase);

        if (deliveryStatus == "NotConfigured" && isTestingEnv)
        {
            deliveryStatus = "DevTestOnly";
            deliveryDetail = "SMTP not configured; OTP returned strictly in Testing environment for automated verification.";
        }

        if (deliveryStatus == "NotConfigured")
        {
            throw new ValidationException("Email OTP delivery is not configured on this server (SMTP/Brevo credentials missing). Contact the administrator.");
        }

        var challenge = new AgreementOtpChallenge
        {
            RentalAgreementId = agreement.Id,
            UserId = userId,
            SignerRole = signerRole,
            DocumentVersionNumber = agreement.VersionNumber,
            DocumentHash = agreement.DocumentHash ?? string.Empty,
            OtpHash = otpHash,
            ExpiresAt = expiresAt,
            AttemptCount = 0,
            MaxAttempts = OtpMaxAttempts,
            IsUsed = false,
            DeliveryStatus = deliveryStatus,
            DeliveryDetail = deliveryDetail,
            RequestedIp = TruncateIp(clientIp)
        };

        if (agreement.Status == "Draft")
        {
            agreement.Status = "PendingSignature";
            agreement.UpdatedAt = now;
        }

        _context.AgreementOtpChallenges.Add(challenge);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = recipientEmail,
            Action = "AGREEMENT_OTP_REQUESTED",
            TargetType = "RentalAgreement",
            TargetId = agreement.Id.ToString(),
            Details = $"{signerRole} requested signing OTP for {agreement.AgreementNumber} v{agreement.VersionNumber} (delivery={deliveryStatus})."
        });

        await _context.SaveChangesAsync(ct);

        return new RequestAgreementOtpResponseDto
        {
            ChallengeId = challenge.Id,
            ExpiresAtUtc = expiresAt,
            VersionNumber = agreement.VersionNumber,
            DocumentHash = agreement.DocumentHash ?? string.Empty,
            DeliveryStatus = deliveryStatus,
            DeliveryDetail = deliveryDetail,
            DevTestOtpCode = isTestingEnv ? otpCode : null
        };
    }

    public async Task<DigitalAgreementDto> VerifyOtpAndSignAsync(
        Guid agreementId,
        Guid userId,
        VerifyAgreementOtpDto dto,
        string? clientIp,
        CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.OtpCode))
            throw new ValidationException("OTP code is required.");

        var agreement = await _context.RentalAgreements
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);

        if (agreement == null)
            throw new NotFoundException("Rental agreement not found.");

        bool isOwner = agreement.OwnerId == userId;
        bool isTenant = agreement.TenantId == userId;
        if (!isOwner && !isTenant)
            throw new UnauthorizedAccessException("Only the named Owner or Tenant may sign this agreement.");

        if (agreement.Status is "Cancelled" or "Expired" || agreement.RevokedAt.HasValue)
            throw new ValidationException("Cannot sign a cancelled, revoked, or expired agreement.");

        if ((isOwner && agreement.IsSignedByOwner) || (isTenant && agreement.IsSignedByTenant))
            throw new ValidationException("Duplicate signature blocked: you have already signed this agreement.");

        if (dto.ExpectedVersionNumber != agreement.VersionNumber ||
            !string.Equals(dto.ExpectedDocumentHash?.Trim(), agreement.DocumentHash, StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationException("Agreement version or document hash changed since you opened it. Please reload and review the latest version.");
        }

        var challenge = await _context.AgreementOtpChallenges
            .Where(o => o.RentalAgreementId == agreementId && o.UserId == userId && !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (challenge == null)
            throw new ValidationException("No active signing OTP found. Please request an OTP first.");

        if (challenge.IsUsed)
            throw new ValidationException("This OTP has already been used. Request a new OTP if needed.");

        var now = DateTime.UtcNow;
        if (challenge.ExpiresAt < now)
            throw new ValidationException("Signing OTP has expired. Please request a new OTP.");

        if (challenge.AttemptCount >= challenge.MaxAttempts)
            throw new ValidationException("Maximum OTP verification attempts exceeded. Please request a new OTP.");

        if (challenge.DocumentVersionNumber != agreement.VersionNumber ||
            !string.Equals(challenge.DocumentHash, agreement.DocumentHash, StringComparison.Ordinal))
        {
            throw new ValidationException("OTP was issued for an older version of this agreement. Please request a new OTP.");
        }

        var providedHash = ComputeSha256Hex($"{agreement.Id}:{userId}:{agreement.VersionNumber}:{dto.OtpCode.Trim()}");
        var matches = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(challenge.OtpHash),
            Encoding.UTF8.GetBytes(providedHash));

        if (!matches)
        {
            challenge.AttemptCount += 1;
            challenge.UpdatedAt = now;
            await _context.SaveChangesAsync(ct);
            var remaining = Math.Max(0, challenge.MaxAttempts - challenge.AttemptCount);
            throw new ValidationException($"Invalid OTP code. {remaining} attempt(s) remaining.");
        }

        // Valid OTP: mark challenge used and apply signature atomically
        challenge.IsUsed = true;
        challenge.UsedAt = now;
        challenge.UpdatedAt = now;

        var safeIp = TruncateIp(clientIp);
        var actorEmail = isOwner ? agreement.Owner.Email : agreement.Tenant.Email;

        if (isOwner)
        {
            agreement.IsSignedByOwner = true;
            agreement.OwnerSignedAt = now;
            agreement.OwnerSignedIp = safeIp;
        }
        else
        {
            agreement.IsSignedByTenant = true;
            agreement.TenantSignedAt = now;
            agreement.TenantSignedIp = safeIp;
        }

        if (agreement.IsSignedByOwner && agreement.IsSignedByTenant)
        {
            agreement.IsSigned = true;
            agreement.SignedAt = now;
            agreement.Status = agreement.StartDate <= now ? "Active" : "FullySigned";
        }
        else
        {
            agreement.Status = "PartiallySigned";
        }
        agreement.UpdatedAt = now;

        var counterpartyId = isOwner ? agreement.TenantId : agreement.OwnerId;
        _context.Notifications.Add(new Notification
        {
            UserId = counterpartyId,
            Title = agreement.IsSigned ? "Rental Agreement Fully Signed" : "Rental Agreement Signed by Counterparty",
            Message = $"Agreement {agreement.AgreementNumber} v{agreement.VersionNumber} status is now {agreement.Status}.",
            Category = "Agreement",
            TargetUrl = isOwner ? "/portal/tenant/agreements" : "/portal/owner/agreements",
            IsRead = false
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId,
            ActorEmail = actorEmail,
            Action = "AGREEMENT_SIGNED_OTP",
            TargetType = "RentalAgreement",
            TargetId = agreement.Id.ToString(),
            Details = $"{(isOwner ? "Owner" : "Tenant")} confirmed {agreement.AgreementNumber} v{agreement.VersionNumber} via Email OTP (status={agreement.Status}, ip={safeIp ?? "n/a"})."
        });

        await _context.SaveChangesAsync(ct);
        return (await GetAgreementByIdAsync(agreement.Id, userId, false, ct))!;
    }

    public async Task<DigitalAgreementDto?> CancelOrRevokeAsync(
        Guid agreementId,
        Guid actorId,
        string? actorEmail,
        bool isAdmin,
        string? reason,
        CancellationToken ct = default)
    {
        var agreement = await _context.RentalAgreements
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);
        if (agreement == null) return null;

        if (!isAdmin && agreement.OwnerId != actorId)
            throw new UnauthorizedAccessException("Only the owning landlord or SuperAdmin can cancel/revoke this agreement.");

        var now = DateTime.UtcNow;
        var note = string.IsNullOrWhiteSpace(reason) ? "Cancelled by authorized party." : reason.Trim();
        if (note.Length > 500) note = note[..500];

        agreement.Status = "Cancelled";
        agreement.RevokedAt = now;
        agreement.RevocationReason = note;
        agreement.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorEmail = actorEmail ?? string.Empty,
            Action = "AGREEMENT_REVOKED",
            TargetType = "RentalAgreement",
            TargetId = agreement.Id.ToString(),
            Details = $"Agreement {agreement.AgreementNumber} cancelled/revoked: {note}"
        });

        await _context.SaveChangesAsync(ct);
        return await GetAgreementByIdAsync(agreement.Id, actorId, isAdmin, ct);
    }

    public async Task<List<DigitalAgreementDto>> GetAllAgreementsForAdminAsync(string? status = null, CancellationToken ct = default)
    {
        var query = _context.RentalAgreements
            .AsNoTracking()
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .Where(a => !a.IsDeleted);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(a => a.Status == status);

        var list = await query.OrderByDescending(a => a.CreatedAt).Take(100).ToListAsync(ct);
        return list.Select(a => MapDto(a, new List<AgreementVersion>())).ToList();
    }

    public async Task<DigitalAgreementDto?> AdminUpdateStatusAsync(
        Guid agreementId,
        UpdateAgreementStatusDto dto,
        Guid adminId,
        string? adminEmail,
        CancellationToken ct = default)
    {
        var allowed = new[] { "Active", "Cancelled", "Expired" };
        if (dto == null || !allowed.Contains(dto.Status, StringComparer.OrdinalIgnoreCase))
            throw new ValidationException("Status must be Active, Cancelled, or Expired.");

        var normalized = allowed.First(s => s.Equals(dto.Status, StringComparison.OrdinalIgnoreCase));
        if (normalized == "Cancelled")
            return await CancelOrRevokeAsync(agreementId, adminId, adminEmail, true, dto.Reason, ct);

        var agreement = await _context.RentalAgreements.FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);
        if (agreement == null) return null;

        agreement.Status = normalized;
        agreement.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = "AGREEMENT_STATUS_UPDATED",
            TargetType = "RentalAgreement",
            TargetId = agreement.Id.ToString(),
            Details = $"SuperAdmin set {agreement.AgreementNumber} status to {normalized}. Note: {dto.Reason ?? "n/a"}"
        });

        await _context.SaveChangesAsync(ct);
        return await GetAgreementByIdAsync(agreement.Id, adminId, true, ct);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private static void ValidateAgreementTerms(decimal rent, decimal deposit, DateTime start, DateTime end, string? terms)
    {
        if (rent <= 0) throw new ValidationException("Monthly rent must be greater than zero.");
        if (deposit < 0) throw new ValidationException("Security deposit cannot be negative.");
        if (end.Date <= start.Date) throw new ValidationException("End date must be after start date.");
        if (string.IsNullOrWhiteSpace(terms) || terms.Trim().Length < 10)
            throw new ValidationException("Rental terms and conditions must be at least 10 characters.");
    }

    public static string ComputeDocumentHash(
        string agreementNumber,
        int versionNumber,
        Guid propertyId,
        Guid ownerId,
        Guid tenantId,
        decimal rent,
        decimal deposit,
        DateTime startUtc,
        DateTime endUtc,
        string terms,
        string? ownerResp,
        string? tenantResp)
    {
        var canonical = $"{agreementNumber}|v{versionNumber}|{propertyId}|{ownerId}|{tenantId}|{rent:F2}|{deposit:F2}|{startUtc:yyyy-MM-dd}|{endUtc:yyyy-MM-dd}|{terms}|{ownerResp ?? ""}|{tenantResp ?? ""}";
        return ComputeSha256Hex(canonical);
    }

    public static string ComputeSha256Hex(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private static string GenerateSecureQrCode()
    {
        var bytes = RandomNumberGenerator.GetBytes(24);
        return Convert.ToBase64String(bytes).Replace("+", "-").Replace("/", "_").TrimEnd('=');
    }

    private static string RandomHex(int byteCount)
        => Convert.ToHexString(RandomNumberGenerator.GetBytes(byteCount));

    private static string? TruncateIp(string? ip)
        => string.IsNullOrWhiteSpace(ip) ? null : (ip.Length > 64 ? ip[..64] : ip);

    private async Task<(string Status, string Detail)> TrySendOtpEmailAsync(string toEmail, string agreementNumber, int version, string otpCode)
    {
        var smtpHost = FirstNonEmpty(_config["Smtp:Host"], Environment.GetEnvironmentVariable("SMTP_HOST"));
        var smtpFrom = FirstNonEmpty(_config["Smtp:FromEmail"], Environment.GetEnvironmentVariable("SMTP_FROM_EMAIL"));
        if (string.IsNullOrWhiteSpace(smtpHost) || string.IsNullOrWhiteSpace(smtpFrom))
            return ("NotConfigured", "SMTP host/sender not configured.");

        try
        {
            var port = int.TryParse(FirstNonEmpty(_config["Smtp:Port"], Environment.GetEnvironmentVariable("SMTP_PORT")), out var p) ? p : 587;
            var smtpUser = FirstNonEmpty(_config["Smtp:Username"], Environment.GetEnvironmentVariable("SMTP_USERNAME"));
            var smtpPass = FirstNonEmpty(_config["Smtp:Password"], Environment.GetEnvironmentVariable("SMTP_PASSWORD"));

            using var client = new SmtpClient(smtpHost, port) { EnableSsl = true, Timeout = 8000 };
            if (!string.IsNullOrWhiteSpace(smtpUser) && !string.IsNullOrWhiteSpace(smtpPass))
                client.Credentials = new NetworkCredential(smtpUser, smtpPass);

            using var msg = new MailMessage(smtpFrom, toEmail)
            {
                Subject = $"StaySpace Agreement Signing OTP — {agreementNumber} (v{version})",
                Body = $"Your one-time verification code to confirm StaySpace Digital Rental Agreement {agreementNumber} (v{version}) is: {otpCode}\n\nThis code expires in {OtpValidityMinutes} minutes. Never share this code with anyone."
            };
            await client.SendMailAsync(msg);
            return ("Sent", "OTP email accepted by SMTP server.");
        }
        catch (Exception ex)
        {
            return ("Failed", $"SMTP delivery failed: {ex.GetType().Name}");
        }
    }

    private static string? FirstNonEmpty(params string?[] values)
        => values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))?.Trim();

    private static DigitalAgreementDto MapDto(RentalAgreement a, List<AgreementVersion> versions) => new()
    {
        Id = a.Id,
        BookingId = a.BookingId,
        PropertyId = a.PropertyId,
        PropertyTitle = a.Property?.Title ?? "Property",
        PropertyArea = a.Property?.Area ?? string.Empty,
        PropertyCity = a.Property?.City ?? string.Empty,
        OwnerId = a.OwnerId,
        OwnerName = a.Owner?.FullName ?? string.Empty,
        OwnerEmail = a.Owner?.Email ?? string.Empty,
        TenantId = a.TenantId,
        TenantName = a.Tenant?.FullName ?? string.Empty,
        TenantEmail = a.Tenant?.Email ?? string.Empty,
        AgreementNumber = a.AgreementNumber,
        Status = a.Status,
        VersionNumber = a.VersionNumber,
        DocumentHash = a.DocumentHash ?? string.Empty,
        QrVerificationCode = a.QrVerificationCode ?? string.Empty,
        MonthlyRent = a.MonthlyRent,
        SecurityDeposit = a.SecurityDeposit,
        StartDate = a.StartDate,
        EndDate = a.EndDate,
        TermsAndConditions = a.TermsAndConditions,
        OwnerResponsibilities = a.OwnerResponsibilities,
        TenantResponsibilities = a.TenantResponsibilities,
        IsSignedByOwner = a.IsSignedByOwner,
        OwnerSignedAt = a.OwnerSignedAt,
        IsSignedByTenant = a.IsSignedByTenant,
        TenantSignedAt = a.TenantSignedAt,
        IsSigned = a.IsSigned,
        SignedAt = a.SignedAt,
        RevokedAt = a.RevokedAt,
        RevocationReason = a.RevocationReason,
        CreatedAt = a.CreatedAt,
        Versions = versions.Select(v => new AgreementVersionDto
        {
            Id = v.Id,
            VersionNumber = v.VersionNumber,
            MonthlyRent = v.MonthlyRent,
            SecurityDeposit = v.SecurityDeposit,
            StartDate = v.StartDate,
            EndDate = v.EndDate,
            TermsAndConditions = v.TermsAndConditions,
            OwnerResponsibilities = v.OwnerResponsibilities,
            TenantResponsibilities = v.TenantResponsibilities,
            DocumentHash = v.DocumentHash,
            ChangeSummary = v.ChangeSummary,
            CreatedAt = v.CreatedAt
        }).ToList()
    };
}
