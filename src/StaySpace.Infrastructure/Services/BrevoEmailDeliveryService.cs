using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using StaySpace.Application.Common.Interfaces;

namespace StaySpace.Infrastructure.Services;

public partial class BrevoEmailDeliveryService : IEmailDeliveryService
{
    private static readonly HttpClient SharedHttp = new()
    {
        Timeout = TimeSpan.FromSeconds(10)
    };

    private static readonly HashSet<string> DisposableDomains = new(StringComparer.OrdinalIgnoreCase)
    {
        "mailinator.com", "tempmail.com", "temp-mail.org", "yopmail.com", "yopmail.fr",
        "guerrillamail.com", "guerrillamail.net", "10minutemail.com", "10minutemail.net",
        "throwawaymail.com", "getnada.com", "dispostable.com", "trashmail.com", "maildrop.cc",
        "fakeinbox.com", "mohmal.com", "sharklasers.com", "grr.la", "mintemail.com",
        "fake.com", "test.com", "asdf.com", "aaa.com", "abc.com", "invalid.com",
        "nonexistent.com", "noemail.com", "mailnesia.com", "burnermail.io", "tempail.com"
    };

    private static readonly HashSet<string> WhitelistedDemoDomains = new(StringComparer.OrdinalIgnoreCase)
    {
        "stayspace.com", "diu.edu.bd", "dmp.gov.bd", "example.com"
    };

    private readonly IConfiguration? _config;
    private readonly ILogger<BrevoEmailDeliveryService>? _logger;
    private readonly HttpClient _http;

    [ActivatorUtilitiesConstructor]
    public BrevoEmailDeliveryService(IConfiguration config, ILogger<BrevoEmailDeliveryService> logger)
        : this(config, logger, null)
    {
    }

    public BrevoEmailDeliveryService(IConfiguration? config, ILogger<BrevoEmailDeliveryService>? logger = null, HttpClient? httpClient = null)
    {
        _config = config;
        _logger = logger;
        _http = httpClient ?? SharedHttp;
    }

    [GeneratedRegex(@"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,24}$", RegexOptions.Compiled)]
    private static partial Regex EmailRegex();

    private string? ApiKey => _config?["Email:BrevoApiKey"] ?? Environment.GetEnvironmentVariable("BREVO_API_KEY");

    public bool CanSend => !string.IsNullOrWhiteSpace(ApiKey);

    public async Task<(bool IsValid, string? Error)> ValidateEmailDeliverabilityAsync(string email, CancellationToken ct = default)
    {
        var normalized = (email ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalized) || normalized.Length > 150 || !EmailRegex().IsMatch(normalized) || normalized.Contains(".."))
            return (false, "Please enter a properly formatted email address (e.g. name@gmail.com).");

        var atIdx = normalized.IndexOf('@');
        var local = normalized[..atIdx];
        var domain = normalized[(atIdx + 1)..];

        if (local.StartsWith('.') || local.EndsWith('.') || domain.StartsWith('-') || domain.EndsWith('-'))
            return (false, "Invalid email username or domain format.");

        if (DisposableDomains.Contains(domain) ||
            domain.Contains("tempmail", StringComparison.OrdinalIgnoreCase) ||
            domain.Contains("yopmail", StringComparison.OrdinalIgnoreCase) ||
            domain.Contains("mailinator", StringComparison.OrdinalIgnoreCase) ||
            domain.Contains("guerrillamail", StringComparison.OrdinalIgnoreCase) ||
            domain.Contains("10minute", StringComparison.OrdinalIgnoreCase))
        {
            return (false, "Temporary or disposable email addresses are not permitted. Please use a permanent email address.");
        }

        var checkMx = string.Equals(_config?["Email:CheckDnsMxRecord"], "true", StringComparison.OrdinalIgnoreCase);
        if (!checkMx || WhitelistedDemoDomains.Contains(domain))
            return (true, null);

        // Query Google DNS-over-HTTPS MX lookup (works cleanly over port 443 even on shared hosting)
        try
        {
            using var resp = await _http.GetAsync($"https://dns.google/resolve?name={Uri.EscapeDataString(domain)}&type=MX", ct);
            if (resp.IsSuccessStatusCode)
            {
                var body = await resp.Content.ReadAsStringAsync(ct);
                using var doc = JsonDocument.Parse(body);
                var status = doc.RootElement.TryGetProperty("Status", out var st) ? st.GetInt32() : -1;
                if (status != 0)
                    return (false, $"Email domain '{domain}' does not exist or cannot receive emails.");

                bool hasMx = doc.RootElement.TryGetProperty("Answer", out var answers) &&
                             answers.ValueKind == JsonValueKind.Array &&
                             answers.GetArrayLength() > 0;

                if (!hasMx)
                    return (false, $"Email domain '{domain}' has no active mail (MX) server. Please enter a real email.");

                return (true, null);
            }
        }
        catch
        {
            // Fallback to native DNS lookup if dns.google is unreachable offline
        }

        try
        {
            var addresses = await Dns.GetHostAddressesAsync(domain, ct);
            if (addresses.Length == 0)
                return (false, $"Email domain '{domain}' could not be resolved.");
        }
        catch
        {
            return (false, $"Email domain '{domain}' does not exist or cannot receive mail.");
        }

        return (true, null);
    }

    public async Task<EmailSendResult> SendOtpEmailAsync(
        string toEmail,
        string recipientName,
        string purposeLabel,
        string otpCode,
        CancellationToken ct = default)
    {
        var subject = $"StaySpace {purposeLabel}: Verification Code {otpCode}";
        var html = $@"
<div style=""font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:auto;border:1px solid #e2e8f0;border-radius:16px;padding:24px;color:#0f172a"">
  <h2 style=""margin:0 0 8px;color:#0f766e"">StaySpace Verification</h2>
  <p style=""font-size:14px;color:#475569"">Hello {WebUtility.HtmlEncode(recipientName)},</p>
  <p style=""font-size:14px;color:#334155"">Use the 6-digit verification code below to complete your <strong>{WebUtility.HtmlEncode(purposeLabel)}</strong>:</p>
  <div style=""margin:20px 0;padding:16px;border-radius:12px;background:#f0fdfa;border:1px solid #99f6e4;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#0f766e"">{WebUtility.HtmlEncode(otpCode)}</div>
  <p style=""font-size:12px;color:#64748b"">This code expires in 10 minutes. If you did not request this, safely ignore this email.</p>
</div>";

        var sent = await SendNotificationEmailAsync(toEmail, recipientName, subject, html, ct);
        if (sent)
            return new EmailSendResult(true, "Brevo", null);

        var allowPreview = string.Equals(_config?["Email:AllowSandboxOtpPreview"], "true", StringComparison.OrdinalIgnoreCase);
        return new EmailSendResult(false, "Sandbox", allowPreview ? otpCode : null);
    }

    public async Task<bool> SendNotificationEmailAsync(
        string toEmail,
        string recipientName,
        string subject,
        string htmlBody,
        CancellationToken ct = default)
    {
        var apiKey = ApiKey;
        if (string.IsNullOrWhiteSpace(apiKey))
            return false;

        var senderEmail = _config?["Email:SenderEmail"] ?? Environment.GetEnvironmentVariable("BREVO_SENDER_EMAIL") ?? "noreply@stayspace.bd";
        var senderName = _config?["Email:SenderName"] ?? "StaySpace Bangladesh";

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
            req.Headers.Add("api-key", apiKey.Trim());
            req.Content = JsonContent.Create(new
            {
                sender = new { name = senderName, email = senderEmail.Trim() },
                to = new[] { new { email = toEmail.Trim(), name = string.IsNullOrWhiteSpace(recipientName) ? toEmail : recipientName } },
                subject,
                htmlContent = htmlBody
            });

            using var resp = await _http.SendAsync(req, ct);
            if (!resp.IsSuccessStatusCode)
            {
                var err = await resp.Content.ReadAsStringAsync(ct);
                _logger?.LogWarning("Brevo API returned HTTP {Status}: {Body}", (int)resp.StatusCode, err);
                return false;
            }
            return true;
        }
        catch (Exception ex)
        {
            _logger?.LogWarning(ex, "Brevo email delivery failed cleanly without blocking flow.");
            return false;
        }
    }
}
