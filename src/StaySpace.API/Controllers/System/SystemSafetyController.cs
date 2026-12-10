using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Safety.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.System;

[ApiController]
[AllowAnonymous]
[Route("api/v1/system/safety")]
[Produces("application/json")]
public class SystemSafetyController : ControllerBase
{
    public const string CronSecretHeader = "X-Safety-Cron-Secret";

    private readonly ISafetyService _safetyService;
    private readonly IConfiguration _config;

    public SystemSafetyController(ISafetyService safetyService, IConfiguration config)
    {
        _safetyService = safetyService;
        _config = config;
    }

    [HttpPost("process-overdue")]
    [SwaggerOperation(Summary = "Protected external cron trigger to process overdue safety check-ins reliably across IIS recycles")]
    public async Task<IActionResult> ProcessOverdue(
        [FromHeader(Name = CronSecretHeader)] string? providedSecret,
        CancellationToken ct)
    {
        var authStatus = ValidateCronSecret(_config, providedSecret);
        if (authStatus == CronAuthResult.NotConfigured)
        {
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                ApiResponse<object>.Failure("Safety cron secret is not configured."));
        }

        if (authStatus == CronAuthResult.Unauthorized)
        {
            return Unauthorized(ApiResponse<object>.Failure("Invalid or missing cron authentication secret."));
        }

        var result = await _safetyService.ProcessOverdueCheckInsAsync(null, ct);
        return Ok(ApiResponse<OverdueProcessingResultDto>.Success(
            result,
            $"Scanned {result.ScannedCount} candidate(s); escalated {result.EscalatedCount} overdue check-in(s)."));
    }

    public enum CronAuthResult { Authorized, Unauthorized, NotConfigured }

    /// <summary>
    /// Validates independent Safety:CronSecret using constant-time comparison.
    /// NEVER falls back to Jwt:Key.
    /// </summary>
    public static CronAuthResult ValidateCronSecret(IConfiguration config, string? providedSecret)
    {
        var expected = !string.IsNullOrWhiteSpace(config["Safety:CronSecret"])
            ? config["Safety:CronSecret"]!.Trim()
            : Environment.GetEnvironmentVariable("SAFETY_CRON_SECRET")?.Trim();

        if (string.IsNullOrWhiteSpace(expected) || expected.Length < 24)
            return CronAuthResult.NotConfigured;

        if (string.IsNullOrWhiteSpace(providedSecret))
            return CronAuthResult.Unauthorized;

        var expectedBytes = Encoding.UTF8.GetBytes(expected);
        var actualBytes = Encoding.UTF8.GetBytes(providedSecret.Trim());
        if (expectedBytes.Length != actualBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes))
        {
            return CronAuthResult.Unauthorized;
        }

        return CronAuthResult.Authorized;
    }
}
