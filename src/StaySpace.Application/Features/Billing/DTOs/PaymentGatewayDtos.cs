using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Billing.DTOs;

public class InitiatePaymentDto
{
    public string Purpose { get; set; } = "RentInvoice"; // RentInvoice | BookingDeposit | AdBoost
    public Guid ReferenceId { get; set; }
    public PaymentMethod Method { get; set; } = PaymentMethod.DigitalPayment;
    public string? FrontendBaseUrl { get; set; }
    public string? ReturnPath { get; set; }
}

public class PaymentSessionResponseDto
{
    public Guid SessionId { get; set; }
    public string OrderId { get; set; } = string.Empty;
    public string SessionToken { get; set; } = string.Empty;
    public string Purpose { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "BDT";
    public PaymentMethod Method { get; set; }
    public string MerchantName { get; set; } = "StaySpace BD Platform";
    public string ItemDescription { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public string? GatewayUrl { get; set; }
    public bool IsExternalRedirect { get; set; }
}

public class ConfirmSimulatedGatewayDto
{
    public Guid SessionId { get; set; }
    public string Outcome { get; set; } = "SUCCESS"; // SUCCESS | FAILED | CANCELLED
    public string? WalletOrCardNumber { get; set; }
    public string? OtpCode { get; set; }
    public string? FailureReason { get; set; }
}

public class PaymentWebhookPayloadDto
{
    public string OrderId { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "BDT";
    public string GatewayTransactionId { get; set; } = string.Empty;
    public string Status { get; set; } = "SUCCESS"; // SUCCESS | FAILED | CANCELLED
    public string? FailureReason { get; set; }
}

public class PaymentVerificationResultDto
{
    public bool Succeeded { get; set; }
    public string Status { get; set; } = string.Empty;
    public string OrderId { get; set; } = string.Empty;
    public string? GatewayTransactionId { get; set; }
    public string? ReceiptNumber { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "BDT";
    public string? Message { get; set; }
}

public class SslCommerzCallbackDto
{
    public string Status { get; set; } = string.Empty;
    public string TranId { get; set; } = string.Empty;
    public string? ValId { get; set; }
    public decimal? Amount { get; set; }
    public decimal? StoreAmount { get; set; }
    public string? Currency { get; set; }
    public string? BankTranId { get; set; }
    public string? CardType { get; set; }
    public string? CardBrand { get; set; }
    public string? ValueA { get; set; }
    public string? ValueB { get; set; }
    public string? Error { get; set; }
    public string? OutcomeHint { get; set; }
}

public class SslCommerzCallbackResultDto
{
    public string RedirectUrl { get; set; } = "/payment/result";
    public PaymentVerificationResultDto Verification { get; set; } = new();
}
