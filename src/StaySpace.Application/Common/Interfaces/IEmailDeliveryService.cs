namespace StaySpace.Application.Common.Interfaces;

public record EmailSendResult(bool SentViaProvider, string ProviderName, string? DevOtpPreview = null);

public interface IEmailDeliveryService
{
    /// <summary>False when no email account is set up, so nothing can be delivered.</summary>
    bool CanSend => true;

    Task<(bool IsValid, string? Error)> ValidateEmailDeliverabilityAsync(string email, CancellationToken ct = default);
    Task<EmailSendResult> SendOtpEmailAsync(string toEmail, string recipientName, string purposeLabel, string otpCode, CancellationToken ct = default);
    Task<bool> SendNotificationEmailAsync(string toEmail, string recipientName, string subject, string htmlBody, CancellationToken ct = default);
}
