using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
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
    private readonly StaySpaceDbContext _context;
    private readonly IConfiguration _config;

    public PaymentGatewayService(StaySpaceDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    public async Task<PaymentSessionResponseDto> InitiatePaymentAsync(Guid payerId, InitiatePaymentDto dto, CancellationToken ct = default)
    {
        if (dto.Method == PaymentMethod.Cash)
            throw new ValidationException("Online gateway session cannot be opened for Cash payments.");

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

            var paid = invoice.Payments.Sum(p => p.Amount);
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
            ExpiresAt = expiresAt
        };
    }

    public async Task<PaymentVerificationResultDto> ConfirmSimulatedCheckoutAsync(Guid payerId, ConfirmSimulatedGatewayDto dto, CancellationToken ct = default)
    {
        var session = await _context.PaymentSessions
            .FirstOrDefaultAsync(s => s.Id == dto.SessionId && s.PayerId == payerId && !s.IsDeleted, ct);

        if (session == null)
            throw new NotFoundException("Payment checkout session not found.");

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

            invoice.Status = InvoiceStatus.Paid;
            invoice.PaidAt = DateTime.UtcNow;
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
                Details = $"Verified {session.GatewayProvider} payment of ৳{session.ExpectedAmount:N0} (Trx: {payload.GatewayTransactionId}, Receipt: {receiptNo})."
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
            boost.IsActive = true;
            boost.StartDate = DateTime.UtcNow;
            boost.EndDate = DateTime.UtcNow.AddDays(boost.BoostDays);
            boost.UpdatedAt = DateTime.UtcNow;

            boost.Advertisement.IsBoosted = true;
            boost.Advertisement.BoostPriority = boost.PriorityScore;
            boost.Advertisement.BoostExpiresAt = boost.EndDate;
            boost.Advertisement.IsApprovedByAdmin = true;
            boost.Advertisement.Status = "Active";
            boost.Advertisement.UpdatedAt = DateTime.UtcNow;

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
                Action = "AD_BOOST_VERIFIED",
                TargetType = "Advertisement",
                TargetId = boost.AdvertisementId.ToString(),
                Details = $"Boosted '{boost.Advertisement.Title}' ({boost.BoostPlanName}, {boost.BoostDays}d) via {session.GatewayProvider} for ৳{session.ExpectedAmount:N0}."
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

    private string ComputeHmacSignature(PaymentWebhookPayloadDto payload)
    {
        var secret = _config["PaymentGateway:WebhookSecret"]
                     ?? _config["Jwt:Key"]
                     ?? Environment.GetEnvironmentVariable("JWT_KEY")
                     ?? throw new InvalidOperationException("Webhook signing key is not configured.");

        var canonical = $"{payload.OrderId}|{payload.Amount:F2}|{payload.Currency}|{payload.GatewayTransactionId}|{payload.Status.Trim().ToUpperInvariant()}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
