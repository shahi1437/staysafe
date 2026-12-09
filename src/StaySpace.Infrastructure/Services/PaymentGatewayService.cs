using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Marketplace;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PaymentGatewayService : IPaymentGatewayService
{
    private static readonly HttpClient SharedHttpClient = new()
    {
        Timeout = TimeSpan.FromSeconds(15)
    };

    private readonly StaySpaceDbContext _context;
    private readonly IConfiguration _config;
    private readonly HttpClient _httpClient;

    [ActivatorUtilitiesConstructor]
    public PaymentGatewayService(StaySpaceDbContext context, IConfiguration config)
        : this(context, config, null)
    {
    }

    public PaymentGatewayService(StaySpaceDbContext context, IConfiguration config, HttpClient? httpClient)
    {
        _context = context;
        _config = config;
        _httpClient = httpClient ?? SharedHttpClient;
    }

    public Task<PaymentSessionResponseDto> InitiatePaymentAsync(Guid payerId, InitiatePaymentDto dto, CancellationToken ct = default)
        => InitiatePaymentAsync(payerId, dto, null, ct);

    public async Task<PaymentSessionResponseDto> InitiatePaymentAsync(Guid payerId, InitiatePaymentDto dto, string? callbackBaseUrl, CancellationToken ct = default)
    {
        if (dto.Method == PaymentMethod.Cash)
            throw new ValidationException("Online gateway session cannot be opened for Cash payments.");

        if (dto.Method == PaymentMethod.SSLCommerz)
        {
            GetSslCommerzSettings();
        }
        else if (!IsSimulatedCheckoutAllowed())
        {
            throw new ValidationException("Only SSLCommerz hosted checkout is enabled. Simulated payment channels are disabled in this environment.");
        }

        decimal amount;
        string itemDescription;

        if (dto.Purpose.Equals("RentInvoice", StringComparison.OrdinalIgnoreCase))
        {
            var invoice = await _context.Invoices
                .Include(i => i.Property)
                .Include(i => i.Payments)
                .FirstOrDefaultAsync(i => i.Id == dto.ReferenceId && i.TenantId == payerId && !i.IsDeleted, ct);

            if (invoice == null)
                throw new NotFoundException("Rent invoice not found for your account.");

            if (invoice.Status == InvoiceStatus.Paid)
                throw new ValidationException("This invoice has already been paid.");

            var paid = invoice.Payments.Where(p => !p.IsDeleted).Sum(p => p.Amount);
            amount = invoice.TotalAmount - paid;
            if (amount <= 0)
                throw new ValidationException("No remaining balance due on this invoice.");

            itemDescription = $"Rent Invoice ({invoice.Month}/{invoice.Year}) - {invoice.Property.Title}";
        }
        else if (dto.Purpose.Equals("BookingDeposit", StringComparison.OrdinalIgnoreCase))
        {
            var booking = await _context.Bookings
                .Include(b => b.Property)
                .FirstOrDefaultAsync(b => b.Id == dto.ReferenceId && b.SeekerId == payerId && !b.IsDeleted, ct);

            if (booking == null)
                throw new NotFoundException("Booking application not found for your account.");

            if (booking.IsDepositPaid)
                throw new ValidationException("Advance deposit has already been paid for this booking.");

            if (booking.Status == BookingStatus.Cancelled || booking.Status == BookingStatus.Rejected)
                throw new ValidationException($"Cannot pay deposit for a {booking.Status} booking.");

            amount = booking.BookingFee > 0 ? booking.BookingFee : Math.Min(2000, booking.MonthlyRent * 0.3m);
            itemDescription = $"Booking Security Deposit - {booking.Property.Title}";
        }
        else if (dto.Purpose.Equals("AdBoost", StringComparison.OrdinalIgnoreCase))
        {
            var boost = await _context.AdvertisementBoosts
                .Include(b => b.Advertisement)
                .FirstOrDefaultAsync(b => b.Id == dto.ReferenceId && b.OwnerId == payerId && !b.IsDeleted, ct);

            if (boost == null)
                throw new NotFoundException("Advertisement boost order not found for your account.");

            if (boost.IsPaid)
                throw new ValidationException("This advertisement boost has already been paid.");

            if (boost.Advertisement.Status is "Rejected" or "Removed")
                throw new ValidationException($"Cannot pay for a boost on an advertisement with status '{boost.Advertisement.Status}'.");

            amount = boost.TotalCost;
            itemDescription = $"{boost.BoostPlanName} ({boost.BoostDays}d) - {boost.Advertisement.Title}";
        }
        else if (dto.Purpose.Equals("AdPublish", StringComparison.OrdinalIgnoreCase))
        {
            var ad = await _context.Advertisements
                .FirstOrDefaultAsync(a => a.Id == dto.ReferenceId && a.OwnerId == payerId && !a.IsDeleted, ct);

            if (ad == null)
                throw new NotFoundException("Advertisement not found for your account.");

            amount = ad.PackageFee > 0 ? ad.PackageFee : 450m;
            itemDescription = $"Advertisement Listing Package ({ad.DurationDays}d) - {ad.Title}";
        }
        else
        {
            throw new ValidationException($"Unsupported payment purpose '{dto.Purpose}'.");
        }

        var shortGuid = Guid.NewGuid().ToString("N")[..8].ToUpper();
        var orderId = $"ORD-{DateTime.UtcNow:yyyyMMdd}-{shortGuid}";
        var sessionToken = $"SES-{Guid.NewGuid():N}";
        var expiresAt = DateTime.UtcNow.AddMinutes(15);

        var session = new PaymentSession
        {
            OrderId = orderId,
            SessionToken = sessionToken,
            PayerId = payerId,
            Purpose = dto.Purpose,
            ReferenceId = dto.ReferenceId,
            ExpectedAmount = amount,
            Currency = "BDT",
            GatewayProvider = dto.Method,
            Status = "Pending",
            ExpiresAt = expiresAt
        };

        _context.PaymentSessions.Add(session);
        await _context.SaveChangesAsync(ct);

        string? gatewayUrl = null;
        var isExternalRedirect = false;

        if (dto.Method == PaymentMethod.SSLCommerz)
        {
            gatewayUrl = await CreateSslCommerzSessionAsync(session, itemDescription, dto, callbackBaseUrl, ct);
            isExternalRedirect = true;
        }

        return new PaymentSessionResponseDto
        {
            SessionId = session.Id,
            OrderId = orderId,
            SessionToken = sessionToken,
            Purpose = session.Purpose,
            Amount = amount,
            Currency = "BDT",
            Method = dto.Method,
            ItemDescription = itemDescription,
            ExpiresAt = expiresAt,
            GatewayUrl = gatewayUrl,
            IsExternalRedirect = isExternalRedirect
        };
    }

    public async Task<SslCommerzCallbackResultDto> HandleSslCommerzCallbackAsync(SslCommerzCallbackDto dto, CancellationToken ct = default)
    {
        var frontendOrigin = ResolveSafeFrontendOrigin(dto.ValueA);
        var returnPath = SanitizeReturnPath(dto.ValueB);
        var tranId = (dto.TranId ?? string.Empty).Trim();

        if (string.IsNullOrWhiteSpace(tranId))
        {
            var missingResult = new PaymentVerificationResultDto
            {
                Succeeded = false,
                Status = "Failed",
                OrderId = string.Empty,
                Currency = "BDT",
                Message = "Missing transaction reference from SSLCommerz callback."
            };
            return new SslCommerzCallbackResultDto
            {
                Verification = missingResult,
                RedirectUrl = BuildFrontendResultUrl(frontendOrigin, missingResult, null, returnPath)
            };
        }

        var session = await _context.PaymentSessions
            .FirstOrDefaultAsync(s => s.OrderId == tranId && !s.IsDeleted, ct);

        if (session == null)
        {
            var notFoundResult = new PaymentVerificationResultDto
            {
                Succeeded = false,
                Status = "Failed",
                OrderId = tranId,
                Currency = "BDT",
                Message = $"Payment session for order {tranId} was not found."
            };
            return new SslCommerzCallbackResultDto
            {
                Verification = notFoundResult,
                RedirectUrl = BuildFrontendResultUrl(frontendOrigin, notFoundResult, null, returnPath)
            };
        }

        if (session.Status != "Pending")
        {
            var settled = new PaymentVerificationResultDto
            {
                Succeeded = session.Status == "Succeeded",
                Status = session.Status,
                OrderId = session.OrderId,
                GatewayTransactionId = session.GatewayTransactionId,
                ReceiptNumber = session.ReceiptNumber,
                Amount = session.ExpectedAmount,
                Currency = session.Currency,
                Message = session.Status == "Succeeded"
                    ? $"Verified SSLCommerz payment completed! Receipt #{session.ReceiptNumber}."
                    : session.FailureReason ?? $"Payment {session.Status}."
            };
            return new SslCommerzCallbackResultDto
            {
                Verification = settled,
                RedirectUrl = BuildFrontendResultUrl(frontendOrigin, settled, session.Purpose, returnPath)
            };
        }

        var hint = (dto.OutcomeHint ?? string.Empty).Trim().ToUpperInvariant();
        var rawStatus = (dto.Status ?? string.Empty).Trim().ToUpperInvariant();

        if (hint == "CANCEL" || rawStatus is "CANCELLED" or "CANCELED")
        {
            var cancelPayload = new PaymentWebhookPayloadDto
            {
                OrderId = session.OrderId,
                Amount = session.ExpectedAmount,
                Currency = session.Currency,
                GatewayTransactionId = !string.IsNullOrWhiteSpace(dto.BankTranId) ? dto.BankTranId.Trim() : $"SSLCZ-CANCEL-{session.OrderId}",
                Status = "CANCELLED",
                FailureReason = !string.IsNullOrWhiteSpace(dto.Error) ? dto.Error : "Customer cancelled payment at SSLCommerz checkout."
            };
            var cancelResult = await ProcessSignedWebhookAsync(cancelPayload, ComputeHmacSignature(cancelPayload), ct);
            return new SslCommerzCallbackResultDto
            {
                Verification = cancelResult,
                RedirectUrl = BuildFrontendResultUrl(frontendOrigin, cancelResult, session.Purpose, returnPath)
            };
        }

        if (hint == "FAIL" || rawStatus is "FAILED" or "UNATTEMPTED" or "EXPIRED" || string.IsNullOrWhiteSpace(dto.ValId))
        {
            var failReason = !string.IsNullOrWhiteSpace(dto.Error)
                ? dto.Error
                : string.IsNullOrWhiteSpace(dto.ValId)
                    ? "SSLCommerz validation token (val_id) was not returned."
                    : $"Payment {rawStatus} at SSLCommerz.";
            var failPayload = new PaymentWebhookPayloadDto
            {
                OrderId = session.OrderId,
                Amount = session.ExpectedAmount,
                Currency = session.Currency,
                GatewayTransactionId = !string.IsNullOrWhiteSpace(dto.BankTranId) ? dto.BankTranId.Trim() : $"SSLCZ-FAIL-{session.OrderId}",
                Status = "FAILED",
                FailureReason = failReason
            };
            var failResult = await ProcessSignedWebhookAsync(failPayload, ComputeHmacSignature(failPayload), ct);
            return new SslCommerzCallbackResultDto
            {
                Verification = failResult,
                RedirectUrl = BuildFrontendResultUrl(frontendOrigin, failResult, session.Purpose, returnPath)
            };
        }

        var validation = await ValidateSslCommerzTransactionAsync(dto.ValId.Trim(), session, dto.BankTranId, ct);
        if (!validation.IsValid)
        {
            var failPayload = new PaymentWebhookPayloadDto
            {
                OrderId = session.OrderId,
                Amount = session.ExpectedAmount,
                Currency = session.Currency,
                GatewayTransactionId = validation.GatewayTransactionId,
                Status = "FAILED",
                FailureReason = validation.Reason
            };
            var failResult = await ProcessSignedWebhookAsync(failPayload, ComputeHmacSignature(failPayload), ct);
            return new SslCommerzCallbackResultDto
            {
                Verification = failResult,
                RedirectUrl = BuildFrontendResultUrl(frontendOrigin, failResult, session.Purpose, returnPath)
            };
        }

        var successPayload = new PaymentWebhookPayloadDto
        {
            OrderId = session.OrderId,
            Amount = session.ExpectedAmount,
            Currency = session.Currency,
            GatewayTransactionId = validation.GatewayTransactionId,
            Status = "SUCCESS"
        };
        var verifiedResult = await ProcessSignedWebhookAsync(successPayload, ComputeHmacSignature(successPayload), ct);
        return new SslCommerzCallbackResultDto
        {
            Verification = verifiedResult,
            RedirectUrl = BuildFrontendResultUrl(frontendOrigin, verifiedResult, session.Purpose, returnPath)
        };
    }

    public async Task<PaymentVerificationResultDto> ConfirmSimulatedCheckoutAsync(Guid payerId, ConfirmSimulatedGatewayDto dto, CancellationToken ct = default)
    {
        if (!IsSimulatedCheckoutAllowed())
            throw new UnauthorizedAccessException("Simulated gateway confirmation is disabled outside explicitly enabled Development/Testing environments.");

        var session = await _context.PaymentSessions
            .FirstOrDefaultAsync(s => s.Id == dto.SessionId && s.PayerId == payerId && !s.IsDeleted, ct);

        if (session == null)
            throw new NotFoundException("Payment checkout session not found.");

        if (session.GatewayProvider == PaymentMethod.SSLCommerz)
            throw new ValidationException("SSLCommerz sessions must be verified through SSLCommerz server-side validation, not simulated confirmation.");

        var normalizedOutcome = dto.Outcome.Trim().ToUpperInvariant();
        if (normalizedOutcome is not ("SUCCESS" or "FAILED" or "CANCELLED"))
            throw new ValidationException("Outcome must be SUCCESS, FAILED, or CANCELLED.");

        if (normalizedOutcome == "SUCCESS")
        {
            var account = (dto.WalletOrCardNumber ?? string.Empty).Replace(" ", "").Replace("-", "");
            if (account.Length < 11)
                throw new ValidationException("Enter a valid 11-digit wallet number or card number to authorize payment.");

            if (string.IsNullOrWhiteSpace(dto.OtpCode) || dto.OtpCode.Trim().Length < 4)
                throw new ValidationException("Enter the 4-6 digit OTP / PIN verification code.");
        }

        var prefix = session.GatewayProvider switch
        {
            PaymentMethod.DigitalPayment => "PAY",
            PaymentMethod.Card => "CARD",
            PaymentMethod.bKash => "BKASH",
            PaymentMethod.Nagad => "NAGAD",
            PaymentMethod.SSLCommerz => "SSLCZ",
            _ => "GW"
        };

        var gatewayTrxId = $"{prefix}-{Guid.NewGuid().ToString("N")[..10].ToUpper()}";
        var webhookPayload = new PaymentWebhookPayloadDto
        {
            OrderId = session.OrderId,
            Amount = session.ExpectedAmount,
            Currency = session.Currency,
            GatewayTransactionId = gatewayTrxId,
            Status = normalizedOutcome,
            FailureReason = dto.FailureReason ?? (normalizedOutcome == "FAILED" ? "Simulated insufficient wallet balance." : null)
        };

        var signature = ComputeHmacSignature(webhookPayload);
        return await ProcessSignedWebhookAsync(webhookPayload, signature, ct);
    }

    public async Task<PaymentVerificationResultDto> ProcessSignedWebhookAsync(PaymentWebhookPayloadDto payload, string signatureHeader, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(signatureHeader))
            throw new UnauthorizedAccessException("Missing gateway webhook signature.");

        var expectedSig = ComputeHmacSignature(payload);
        var actualBytes = Encoding.UTF8.GetBytes(signatureHeader.Trim());
        var expectedBytes = Encoding.UTF8.GetBytes(expectedSig);

        if (actualBytes.Length != expectedBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(actualBytes, expectedBytes))
        {
            throw new UnauthorizedAccessException("Invalid HMAC gateway callback signature.");
        }

        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        var session = await _context.PaymentSessions
            .FirstOrDefaultAsync(s => s.OrderId == payload.OrderId && !s.IsDeleted, ct);

        if (session == null)
            throw new NotFoundException($"Payment session for order {payload.OrderId} not found.");

        // Idempotency: return existing final state if already processed
        if (session.Status != "Pending")
        {
            return new PaymentVerificationResultDto
            {
                Succeeded = session.Status == "Succeeded",
                Status = session.Status,
                OrderId = session.OrderId,
                GatewayTransactionId = session.GatewayTransactionId,
                ReceiptNumber = session.ReceiptNumber,
                Amount = session.ExpectedAmount,
                Currency = session.Currency,
                Message = $"Payment already finalized as {session.Status}."
            };
        }

        if (session.ExpiresAt < DateTime.UtcNow)
        {
            session.Status = "Expired";
            session.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            throw new ValidationException("Payment checkout session expired. Please initiate a new payment.");
        }

        if (!string.Equals(payload.Currency, session.Currency, StringComparison.OrdinalIgnoreCase) ||
            payload.Amount != session.ExpectedAmount)
        {
            throw new ValidationException("Payment webhook amount or currency mismatch detected.");
        }

        var normalizedStatus = payload.Status.Trim().ToUpperInvariant();
        if (normalizedStatus != "SUCCESS")
        {
            session.Status = normalizedStatus == "CANCELLED" ? "Cancelled" : "Failed";
            session.GatewayTransactionId = payload.GatewayTransactionId;
            session.FailureReason = payload.FailureReason ?? $"Payment {session.Status} at gateway.";
            session.CompletedAt = DateTime.UtcNow;
            session.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return new PaymentVerificationResultDto
            {
                Succeeded = false,
                Status = session.Status,
                OrderId = session.OrderId,
                GatewayTransactionId = session.GatewayTransactionId,
                Amount = session.ExpectedAmount,
                Currency = session.Currency,
                Message = session.FailureReason
            };
        }

        if (string.IsNullOrWhiteSpace(payload.GatewayTransactionId))
            throw new ValidationException("Gateway transaction ID is required.");

        var duplicateTrxUsedElsewhere = await _context.PaymentSessions
            .AsNoTracking()
            .AnyAsync(s => s.Id != session.Id &&
                           s.GatewayTransactionId == payload.GatewayTransactionId &&
                           s.Status == "Succeeded" &&
                           !s.IsDeleted, ct);
        if (duplicateTrxUsedElsewhere)
            throw new ValidationException("Duplicate gateway transaction ID detected (replay blocked).");

        // Verified SUCCESS callback — fulfill target business entity atomically
        var receiptNo = $"REC-{DateTime.UtcNow.Year}-{Guid.NewGuid().ToString("N")[..6].ToUpper()}";
        session.Status = "Succeeded";
        session.GatewayTransactionId = payload.GatewayTransactionId;
        session.ReceiptNumber = receiptNo;
        session.CompletedAt = DateTime.UtcNow;
        session.UpdatedAt = DateTime.UtcNow;

        if (session.Purpose.Equals("RentInvoice", StringComparison.OrdinalIgnoreCase))
        {
            var invoice = await _context.Invoices
                .Include(i => i.Payments)
                .FirstOrDefaultAsync(i => i.Id == session.ReferenceId && !i.IsDeleted, ct);

            if (invoice == null)
                throw new NotFoundException("Target invoice not found during webhook processing.");

            if (invoice.Status == InvoiceStatus.Paid)
                throw new ValidationException("Invoice is already marked Paid (idempotency violation blocked).");

            var duplicatePaymentRecord = invoice.Payments.Any(p => !p.IsDeleted && p.TransactionId == payload.GatewayTransactionId);
            if (duplicatePaymentRecord)
                throw new ValidationException("Duplicate payment transaction for this invoice was blocked.");

            var alreadyPaid = invoice.Payments.Where(p => !p.IsDeleted).Sum(p => p.Amount);
            var remaining = invoice.TotalAmount - alreadyPaid;
            if (remaining <= 0m)
                throw new ValidationException("No remaining balance due on this invoice.");

            if (session.ExpectedAmount > remaining + 0.01m)
                throw new ValidationException("Payment amount exceeds remaining balance on this invoice.");

            var cumulativePaid = alreadyPaid + session.ExpectedAmount;
            invoice.Status = cumulativePaid >= invoice.TotalAmount - 0.01m
                ? InvoiceStatus.Paid
                : InvoiceStatus.PartiallyPaid;
            if (invoice.Status == InvoiceStatus.Paid)
            {
                invoice.PaidAt = DateTime.UtcNow;
            }
            invoice.PaymentMethod = session.GatewayProvider;
            invoice.UpdatedAt = DateTime.UtcNow;

            _context.Payments.Add(new Payment
            {
                InvoiceId = invoice.Id,
                PayerId = session.PayerId,
                Amount = session.ExpectedAmount,
                PaymentMethod = session.GatewayProvider,
                TransactionId = payload.GatewayTransactionId,
                ReceiptNumber = receiptNo,
                PaidAt = DateTime.UtcNow
            });

            _context.AuditLogs.Add(new AuditLog
            {
                ActorId = session.PayerId,
                Action = "RENT_PAYMENT_VERIFIED",
                TargetType = "Invoice",
                TargetId = invoice.Id.ToString(),
                Details = $"Verified {session.GatewayProvider} payment of ৳{session.ExpectedAmount:N0} (Status: {invoice.Status}, Trx: {payload.GatewayTransactionId}, Receipt: {receiptNo})."
            });
        }
        else if (session.Purpose.Equals("BookingDeposit", StringComparison.OrdinalIgnoreCase))
        {
            var booking = await _context.Bookings
                .FirstOrDefaultAsync(b => b.Id == session.ReferenceId && !b.IsDeleted, ct);

            if (booking == null)
                throw new NotFoundException("Target booking not found during webhook processing.");

            booking.IsDepositPaid = true;
            booking.DepositPaidAt = DateTime.UtcNow;
            booking.DepositTransactionId = payload.GatewayTransactionId;
            booking.UpdatedAt = DateTime.UtcNow;

            _context.AuditLogs.Add(new AuditLog
            {
                ActorId = session.PayerId,
                Action = "DEPOSIT_PAYMENT_VERIFIED",
                TargetType = "Booking",
                TargetId = booking.Id.ToString(),
                Details = $"Verified {session.GatewayProvider} advance deposit of ৳{session.ExpectedAmount:N0} (Trx: {payload.GatewayTransactionId})."
            });
        }
        else if (session.Purpose.Equals("AdBoost", StringComparison.OrdinalIgnoreCase))
        {
            var boost = await _context.AdvertisementBoosts
                .Include(b => b.Advertisement)
                .FirstOrDefaultAsync(b => b.Id == session.ReferenceId && !b.IsDeleted, ct);

            if (boost == null)
                throw new NotFoundException("Target advertisement boost not found during webhook processing.");

            boost.IsPaid = true;
            boost.StartDate = DateTime.UtcNow;
            boost.EndDate = DateTime.UtcNow.AddDays(boost.BoostDays);
            boost.UpdatedAt = DateTime.UtcNow;

            // Preserve SuperAdmin moderation: paying for a boost NEVER auto-approves or revives a Pending/Rejected/Removed ad.
            var canActivateBoost = boost.Advertisement.IsApprovedByAdmin &&
                                   string.Equals(boost.Advertisement.Status, "Active", StringComparison.OrdinalIgnoreCase);

            boost.IsActive = canActivateBoost;
            if (canActivateBoost)
            {
                boost.Advertisement.IsBoosted = true;
                boost.Advertisement.BoostPriority = boost.PriorityScore;
                boost.Advertisement.BoostExpiresAt = boost.EndDate;
                boost.Advertisement.UpdatedAt = DateTime.UtcNow;
            }

            _context.AdvertisementPayments.Add(new AdvertisementPayment
            {
                AdvertisementId = boost.AdvertisementId,
                AdvertisementBoostId = boost.Id,
                PayerId = session.PayerId,
                PaymentType = "AdBoost",
                Amount = session.ExpectedAmount,
                PaymentMethod = session.GatewayProvider,
                TransactionId = payload.GatewayTransactionId,
                ReceiptNumber = receiptNo,
                PaidAt = DateTime.UtcNow
            });

            _context.AuditLogs.Add(new AuditLog
            {
                ActorId = session.PayerId,
                Action = canActivateBoost ? "AD_BOOST_VERIFIED" : "AD_BOOST_PAID_PENDING_MODERATION",
                TargetType = "Advertisement",
                TargetId = boost.AdvertisementId.ToString(),
                Details = canActivateBoost
                    ? $"Boosted '{boost.Advertisement.Title}' ({boost.BoostPlanName}, {boost.BoostDays}d) via {session.GatewayProvider} for ৳{session.ExpectedAmount:N0}."
                    : $"Boost payment recorded for '{boost.Advertisement.Title}' (Ad status: {boost.Advertisement.Status}); activation held pending SuperAdmin moderation."
            });
        }
        else if (session.Purpose.Equals("AdPublish", StringComparison.OrdinalIgnoreCase))
        {
            var ad = await _context.Advertisements
                .FirstOrDefaultAsync(a => a.Id == session.ReferenceId && !a.IsDeleted, ct);

            if (ad == null)
                throw new NotFoundException("Target advertisement not found.");

            if (ad.IsApprovedByAdmin) ad.Status = "Active";
            ad.UpdatedAt = DateTime.UtcNow;

            _context.AdvertisementPayments.Add(new AdvertisementPayment
            {
                AdvertisementId = ad.Id,
                PayerId = session.PayerId,
                PaymentType = "AdPublish",
                Amount = session.ExpectedAmount,
                PaymentMethod = session.GatewayProvider,
                TransactionId = payload.GatewayTransactionId,
                ReceiptNumber = receiptNo,
                PaidAt = DateTime.UtcNow
            });
        }

        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return new PaymentVerificationResultDto
        {
            Succeeded = true,
            Status = "Succeeded",
            OrderId = session.OrderId,
            GatewayTransactionId = payload.GatewayTransactionId,
            ReceiptNumber = receiptNo,
            Amount = session.ExpectedAmount,
            Currency = session.Currency,
            Message = $"Verified {session.GatewayProvider} payment completed! Receipt #{receiptNo}."
        };
    }

    private bool IsSimulatedCheckoutAllowed()
    {
        if (!string.Equals(_config["PaymentGateway:AllowSimulatedCheckout"], "true", StringComparison.OrdinalIgnoreCase))
            return false;

        var env = FirstNonEmpty(
            _config["ASPNETCORE_ENVIRONMENT"],
            _config["DOTNET_ENVIRONMENT"],
            Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"),
            Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT"));

        // Strict allowlist: ONLY explicitly Development or Testing environments may use simulated checkout.
        // Always denied in Production, Staging, empty/unset, or unknown environments.
        return string.Equals(env, "Development", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(env, "Testing", StringComparison.OrdinalIgnoreCase);
    }

    private string ComputeHmacSignature(PaymentWebhookPayloadDto payload)
    {
        var secret = FirstNonEmpty(
            _config["PaymentGateway:WebhookSecret"],
            Environment.GetEnvironmentVariable("PAYMENT_WEBHOOK_SECRET"));

        if (string.IsNullOrWhiteSpace(secret) || secret.Length < 32)
            throw new InvalidOperationException("PaymentGateway:WebhookSecret is not configured or shorter than 32 characters.");

        var canonical = $"{payload.OrderId}|{payload.Amount:F2}|{payload.Currency}|{payload.GatewayTransactionId}|{payload.Status.Trim().ToUpperInvariant()}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private (string StoreId, string StorePassword, string GatewayUrl, string ValidationUrl) GetSslCommerzSettings()
    {
        var enabled = !string.Equals(_config["SslCommerz:Enabled"], "false", StringComparison.OrdinalIgnoreCase);
        if (!enabled)
            throw new ValidationException("SSLCommerz gateway is currently disabled.");

        var storeId = FirstNonEmpty(_config["SslCommerz:StoreId"], Environment.GetEnvironmentVariable("SSLCOMMERZ_STORE_ID"));
        var storePassword = FirstNonEmpty(_config["SslCommerz:StorePassword"], Environment.GetEnvironmentVariable("SSLCOMMERZ_STORE_PASSWORD"));

        if (string.IsNullOrWhiteSpace(storeId) || string.IsNullOrWhiteSpace(storePassword))
            throw new ValidationException("SSLCommerz store credentials are not configured.");

        var gatewayUrl = FirstNonEmpty(_config["SslCommerz:GatewayUrl"], "https://sandbox.sslcommerz.com/gwprocess/v4/api.php")!;
        var validationUrl = FirstNonEmpty(_config["SslCommerz:ValidationUrl"], "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php")!;
        return (storeId, storePassword, gatewayUrl, validationUrl);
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

    private async Task<string> CreateSslCommerzSessionAsync(
        PaymentSession session,
        string itemDescription,
        InitiatePaymentDto dto,
        string? callbackBaseUrl,
        CancellationToken ct)
    {
        var settings = GetSslCommerzSettings();
        var payer = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == session.PayerId && !u.IsDeleted)
            .Select(u => new { u.FullName, u.Email, u.Phone })
            .FirstOrDefaultAsync(ct);

        var frontendOrigin = ResolveSafeFrontendOrigin(dto.FrontendBaseUrl);
        var returnPath = SanitizeReturnPath(dto.ReturnPath);
        var callbackBase = ResolveCallbackBaseUrl(callbackBaseUrl, frontendOrigin);

        var safeProductName = itemDescription.Length > 100 ? itemDescription[..100] : itemDescription;
        var formFields = new Dictionary<string, string>
        {
            ["store_id"] = settings.StoreId,
            ["store_passwd"] = settings.StorePassword,
            ["total_amount"] = session.ExpectedAmount.ToString("F2", CultureInfo.InvariantCulture),
            ["currency"] = session.Currency,
            ["tran_id"] = session.OrderId,
            ["success_url"] = $"{callbackBase}/api/v1/client/payments/sslcommerz/callback?outcome=success",
            ["fail_url"] = $"{callbackBase}/api/v1/client/payments/sslcommerz/callback?outcome=fail",
            ["cancel_url"] = $"{callbackBase}/api/v1/client/payments/sslcommerz/callback?outcome=cancel",
            ["ipn_url"] = $"{callbackBase}/api/v1/client/payments/sslcommerz/ipn",
            ["shipping_method"] = "NO",
            ["product_name"] = safeProductName,
            ["product_category"] = "Accommodation",
            ["product_profile"] = "general",
            ["cus_name"] = string.IsNullOrWhiteSpace(payer?.FullName) ? "StaySpace Customer" : payer.FullName,
            ["cus_email"] = string.IsNullOrWhiteSpace(payer?.Email) ? "customer@stayspace.bd" : payer.Email,
            ["cus_add1"] = "Dhaka",
            ["cus_city"] = "Dhaka",
            ["cus_postcode"] = "1207",
            ["cus_country"] = "Bangladesh",
            ["cus_phone"] = string.IsNullOrWhiteSpace(payer?.Phone) ? "01711111111" : payer.Phone,
            ["value_a"] = frontendOrigin,
            ["value_b"] = returnPath
        };

        try
        {
            using var content = new FormUrlEncodedContent(formFields);
            using var response = await _httpClient.PostAsync(settings.GatewayUrl, content, ct);
            var body = await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                await MarkSessionInitiationFailedAsync(session, $"SSLCommerz HTTP {(int)response.StatusCode}", ct);
                throw new ValidationException($"Unable to connect to SSLCommerz sandbox (HTTP {(int)response.StatusCode}).");
            }

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            var status = root.TryGetProperty("status", out var statusEl) ? statusEl.GetString() : null;
            var gatewayPageUrl = root.TryGetProperty("GatewayPageURL", out var urlEl) ? urlEl.GetString() : null;
            var failedReason = root.TryGetProperty("failedreason", out var reasonEl) ? reasonEl.GetString() : null;

            if (!string.Equals(status, "SUCCESS", StringComparison.OrdinalIgnoreCase) ||
                string.IsNullOrWhiteSpace(gatewayPageUrl) ||
                !Uri.TryCreate(gatewayPageUrl, UriKind.Absolute, out var parsedUrl) ||
                parsedUrl.Scheme != Uri.UriSchemeHttps)
            {
                var err = string.IsNullOrWhiteSpace(failedReason) ? "GatewayPageURL missing in SSLCommerz response." : failedReason;
                await MarkSessionInitiationFailedAsync(session, err, ct);
                throw new ValidationException($"SSLCommerz checkout session failed: {err}");
            }

            return gatewayPageUrl;
        }
        catch (ValidationException)
        {
            throw;
        }
        catch (Exception ex)
        {
            await MarkSessionInitiationFailedAsync(session, ex.Message, ct);
            throw new ValidationException($"Could not reach SSLCommerz sandbox: {ex.Message}");
        }
    }

    private async Task MarkSessionInitiationFailedAsync(PaymentSession session, string reason, CancellationToken ct)
    {
        session.Status = "Failed";
        session.FailureReason = reason.Length > 450 ? reason[..450] : reason;
        session.CompletedAt = DateTime.UtcNow;
        session.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
    }

    private async Task<(bool IsValid, string GatewayTransactionId, string? Reason)> ValidateSslCommerzTransactionAsync(
        string valId,
        PaymentSession session,
        string? callbackBankTranId,
        CancellationToken ct)
    {
        var fallbackTrxId = !string.IsNullOrWhiteSpace(callbackBankTranId) ? callbackBankTranId.Trim() : valId;
        var settings = GetSslCommerzSettings();
        var requestUrl = $"{settings.ValidationUrl}?val_id={Uri.EscapeDataString(valId)}&store_id={Uri.EscapeDataString(settings.StoreId)}&store_passwd={Uri.EscapeDataString(settings.StorePassword)}&format=json";

        try
        {
            using var response = await _httpClient.GetAsync(requestUrl, ct);
            var body = await response.Content.ReadAsStringAsync(ct);
            if (!response.IsSuccessStatusCode)
                return (false, fallbackTrxId, $"SSLCommerz validation API returned HTTP {(int)response.StatusCode}.");

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            var status = (root.TryGetProperty("status", out var sEl) ? sEl.GetString() : null) ?? string.Empty;
            var tranId = (root.TryGetProperty("tran_id", out var tEl) ? tEl.GetString() : null) ?? string.Empty;
            var bankTranId = root.TryGetProperty("bank_tran_id", out var bEl) ? bEl.GetString() : null;
            var rawTrxId = !string.IsNullOrWhiteSpace(bankTranId) ? bankTranId.Trim() : fallbackTrxId;
            var resolvedTrxId = rawTrxId.Length > 100 ? rawTrxId[..100] : rawTrxId;

            if (!status.Equals("VALID", StringComparison.OrdinalIgnoreCase) &&
                !status.Equals("VALIDATED", StringComparison.OrdinalIgnoreCase))
            {
                return (false, resolvedTrxId, $"SSLCommerz validation rejected transaction (status: {status}).");
            }

            if (!string.Equals(tranId.Trim(), session.OrderId, StringComparison.OrdinalIgnoreCase))
                return (false, resolvedTrxId, "Validated SSLCommerz transaction ID does not match StaySpace order.");

            var currencyStr = (root.TryGetProperty("currency_type", out var ctEl) ? ctEl.GetString() : null)
                              ?? (root.TryGetProperty("currency", out var cEl) ? cEl.GetString() : null)
                              ?? "BDT";
            if (!currencyStr.Equals(session.Currency, StringComparison.OrdinalIgnoreCase))
                return (false, resolvedTrxId, $"Currency mismatch detected ({currencyStr} vs {session.Currency}).");

            var rawAmount = GetJsonStringOrNumber(root, "currency_amount") ?? GetJsonStringOrNumber(root, "amount");
            if (!decimal.TryParse(rawAmount, NumberStyles.Any, CultureInfo.InvariantCulture, out var validatedAmount) ||
                Math.Abs(validatedAmount - session.ExpectedAmount) > 0.01m)
            {
                return (false, resolvedTrxId, "Validated SSLCommerz payment amount mismatch detected.");
            }

            return (true, resolvedTrxId, null);
        }
        catch (Exception ex)
        {
            return (false, fallbackTrxId, $"SSLCommerz validation request failed: {ex.Message}");
        }
    }

    private static string? GetJsonStringOrNumber(JsonElement root, string propertyName)
    {
        if (!root.TryGetProperty(propertyName, out var el))
            return null;

        return el.ValueKind switch
        {
            JsonValueKind.String => el.GetString(),
            JsonValueKind.Number => el.GetRawText(),
            _ => null
        };
    }

    private string ResolveSafeFrontendOrigin(string? requestedOrigin)
    {
        var fallback = FirstNonEmpty(_config["SslCommerz:DefaultFrontendUrl"], "https://staysafe-bd.vercel.app")!.TrimEnd('/');
        if (string.IsNullOrWhiteSpace(requestedOrigin))
            return fallback;

        if (!Uri.TryCreate(requestedOrigin.Trim(), UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            return fallback;
        }

        var normalized = uri.GetLeftPart(UriPartial.Authority).TrimEnd('/');
        var allowed = _config.GetSection("CorsOrigins")
            .GetChildren()
            .Select(c => c.Value)
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Select(v => v!.TrimEnd('/'));
        if (allowed.Any(o => string.Equals(o, normalized, StringComparison.OrdinalIgnoreCase)) ||
            string.Equals(normalized, fallback, StringComparison.OrdinalIgnoreCase) ||
            (uri.IsLoopback && uri.Scheme == Uri.UriSchemeHttp))
        {
            return normalized;
        }

        return fallback;
    }

    private static string ResolveCallbackBaseUrl(string? serverCallbackBase, string safeFrontendOrigin)
    {
        if (safeFrontendOrigin.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            return safeFrontendOrigin.TrimEnd('/');

        if (!string.IsNullOrWhiteSpace(serverCallbackBase) &&
            Uri.TryCreate(serverCallbackBase.Trim(), UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
        {
            return uri.GetLeftPart(UriPartial.Authority).TrimEnd('/');
        }

        return safeFrontendOrigin.TrimEnd('/');
    }

    private static string SanitizeReturnPath(string? rawPath)
    {
        if (string.IsNullOrWhiteSpace(rawPath))
            return string.Empty;

        var trimmed = rawPath.Trim();
        if (!trimmed.StartsWith('/') || trimmed.StartsWith("//"))
            return string.Empty;

        return trimmed.Length > 200 ? string.Empty : trimmed;
    }

    private static string BuildFrontendResultUrl(
        string frontendOrigin,
        PaymentVerificationResultDto result,
        string? purpose,
        string returnPath)
    {
        var query = new List<string>
        {
            $"status={Uri.EscapeDataString(result.Status)}",
            $"succeeded={(result.Succeeded ? "true" : "false")}",
            $"orderId={Uri.EscapeDataString(result.OrderId)}",
            $"amount={Uri.EscapeDataString(result.Amount.ToString("F2", CultureInfo.InvariantCulture))}",
            $"currency={Uri.EscapeDataString(result.Currency)}"
        };

        if (!string.IsNullOrWhiteSpace(result.GatewayTransactionId))
            query.Add($"tranId={Uri.EscapeDataString(result.GatewayTransactionId)}");
        if (!string.IsNullOrWhiteSpace(result.ReceiptNumber))
            query.Add($"receipt={Uri.EscapeDataString(result.ReceiptNumber)}");
        if (!string.IsNullOrWhiteSpace(purpose))
            query.Add($"purpose={Uri.EscapeDataString(purpose)}");
        if (!string.IsNullOrWhiteSpace(result.Message))
            query.Add($"message={Uri.EscapeDataString(result.Message)}");
        if (!string.IsNullOrWhiteSpace(returnPath))
            query.Add($"returnTo={Uri.EscapeDataString(returnPath)}");

        return $"{frontendOrigin.TrimEnd('/')}/payment/result?{string.Join("&", query)}";
    }
}
