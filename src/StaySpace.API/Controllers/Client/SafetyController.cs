using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Safety.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
[Route("api/v1/client/safety")]
[Produces("application/json")]
public class SafetyController : ControllerBase
{
    private readonly ISafetyService _safetyService;

    public SafetyController(ISafetyService safetyService)
    {
        _safetyService = safetyService;
    }

    [HttpGet("status")]
    [SwaggerOperation(Summary = "Get trusted contacts, active check-in timer, and SOS history")]
    public async Task<IActionResult> GetStatus(CancellationToken ct)
    {
        var status = await _safetyService.GetMySafetyStatusAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<SafetyCenterStatusDto>.Success(status));
    }

    [HttpPut("profile")]
    [SwaggerOperation(Summary = "Save Women & Solo Safety Mode trusted contacts and consent preferences")]
    public async Task<IActionResult> UpdateProfile([FromBody] SafetyProfileDto dto, CancellationToken ct)
    {
        var saved = await _safetyService.UpsertSafetyProfileAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SafetyProfileDto>.Success(saved, "Safety profile & trusted contacts saved."));
    }

    [HttpPost("check-in/start")]
    [SwaggerOperation(Summary = "Start a 'Check-In Safe Timer' with optional consent-based GPS coordinates")]
    public async Task<IActionResult> StartCheckIn([FromBody] StartSafetyCheckInDto dto, CancellationToken ct)
    {
        var timer = await _safetyService.StartCheckInTimerAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SafetyCheckInDto>.Success(timer, "Safety check-in timer started."));
    }

    [HttpPost("check-in/{id}/confirm-ok")]
    [SwaggerOperation(Summary = "Tap 'I am OK' to close active check-in timer safely")]
    public async Task<IActionResult> ConfirmOk([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _safetyService.ConfirmCheckInOkAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Check-in timer not found."));
        return Ok(ApiResponse<bool>.Success(true, "Glad you are safe! Check-in marked complete."));
    }

    [HttpPost("check-in/{id}/cancel")]
    [SwaggerOperation(Summary = "Cancel active check-in timer")]
    public async Task<IActionResult> Cancel([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _safetyService.CancelCheckInAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Check-in timer not found."));
        return Ok(ApiResponse<bool>.Success(true, "Safety timer cancelled."));
    }

    [HttpPost("sos")]
    [SwaggerOperation(Summary = "Trigger One-Tap SOS alert with consent-based GPS location & WhatsApp/Telegram emergency share links")]
    public async Task<IActionResult> TriggerSos([FromBody] TriggerSosDto dto, CancellationToken ct)
    {
        var alert = await _safetyService.TriggerOneTapSosAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SosAlertDto>.Success(alert, "SOS alert logged & WhatsApp/Telegram links generated!"));
    }
}
