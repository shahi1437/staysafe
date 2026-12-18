using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Police;

[ApiController]
[Authorize(Roles = "Police")]
[Route("api/v1/police")]
[Produces("application/json")]
[RecordSignIn(Failures = true)]
public class PolicePortalController : ControllerBase
{
    private readonly IPolicePortalService _policeService;
    private readonly IAuthService _authService;

    public PolicePortalController(IPolicePortalService policeService, IAuthService authService)
    {
        _policeService = policeService;
        _authService = authService;
    }

    [HttpPost("auth/login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [SwaggerOperation(Summary = "Authenticate a verified Police Officer for the Verification Portal")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var response = await _authService.PoliceLoginAsync(request, ct);
        return Ok(ApiResponse<AuthResponse>.Success(response, "Officer authenticated."));
    }

    [HttpGet("profile")]
    [SwaggerOperation(Summary = "Get authenticated police officer badge, thana, and verification status")]
    public async Task<IActionResult> GetProfile(CancellationToken ct)
    {
        var profile = await _policeService.GetMyProfileAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<PoliceOfficerProfileDto>.Success(profile));
    }

    [HttpPut("profile")]
    [SwaggerOperation(Summary = "Update officer badge, rank, or thana information")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdatePoliceProfileDto dto, CancellationToken ct)
    {
        var profile = await _policeService.UpdateMyProfileAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<PoliceOfficerProfileDto>.Success(profile, "Officer profile updated."));
    }

    [HttpPost("search")]
    [SwaggerOperation(Summary = "Query tenant NID, phone, property, and landlord records with mandatory reason & audit logging")]
    public async Task<IActionResult> Search([FromBody] PoliceSearchRequestDto dto, CancellationToken ct)
    {
        var response = await _policeService.SearchAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<PoliceSearchResponseDto>.Success(response));
    }

    [HttpGet("logs")]
    [SwaggerOperation(Summary = "View immutable verification query logs created by the authenticated officer")]
    public async Task<IActionResult> GetMyLogs(CancellationToken ct)
    {
        var logs = await _policeService.GetAccessLogsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<PoliceAccessLogDto>>.Success(logs));
    }
}
