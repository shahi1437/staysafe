namespace StaySpace.Application.Common.Interfaces;

public record EmailSendResult(bool SentViaProvider, string ProviderName, string? DevOtpPreview = null);

public interface IEmailDeliveryService
{
    Task<(bool IsValid, string? Error)> ValidateEmailDeliverabilityAsync(string email, CancellationToken ct = default);
    Task<EmailSendResult> SendOtpEmailAsync(string toEmail, string recipientName, string purposeLabel, string otpCode, CancellationToken ct = default);
    Task<bool> SendNotificationEmailAsync(string toEmail, string recipientName, string subject, string htmlBody, CancellationToken ct = default);
}
