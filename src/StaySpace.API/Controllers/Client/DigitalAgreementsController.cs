using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Trust.DTOs;
using StaySpace.Application.Features.Trust.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/agreements")]
[Produces("application/json")]
public class DigitalAgreementsController : ControllerBase
{
    private readonly IDigitalAgreementService _agreementService;
    private readonly IConfiguration _config;

    public DigitalAgreementsController(IDigitalAgreementService agreementService, IConfiguration config)
    {
        _agreementService = agreementService;
        _config = config;
    }

    [HttpGet("my")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "List digital rental agreements where the authenticated user is Owner or Tenant")]
    public async Task<IActionResult> GetMyAgreements(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var list = await _agreementService.GetMyAgreementsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<DigitalAgreementDto>>.Success(list));
    }

    [HttpGet("{agreementId:guid}")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get full agreement details and version history (Owner, Tenant, or SuperAdmin only)")]
    public async Task<IActionResult> GetById([FromRoute] Guid agreementId, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var dto = await _agreementService.GetAgreementByIdAsync(agreementId, User.GetUserId(), User.IsInRole("SuperAdmin"), ct);
        if (dto == null) return NotFound(ApiResponse<object>.Failure("Rental agreement not found."));
        return Ok(ApiResponse<DigitalAgreementDto>.Success(dto));
    }

    [HttpPost]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Create a new digital rental agreement with version snapshot, SHA-256 hash, and QR code")]
    public async Task<IActionResult> Create([FromBody] CreateDigitalAgreementDto dto, CancellationToken ct)
    {
        var created = await _agreementService.CreateAgreementAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<DigitalAgreementDto>.Success(created, "Digital rental agreement created."));
    }

    [HttpPut("{agreementId:guid}")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Update an unsigned agreement and create a new immutable version snapshot")]
    public async Task<IActionResult> UpdateDraft(
        [FromRoute] Guid agreementId,
        [FromBody] UpdateDigitalAgreementDto dto,
        CancellationToken ct)
    {
        var updated = await _agreementService.UpdateDraftAgreementAsync(User.GetUserId(), agreementId, dto, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Rental agreement not found."));
        return Ok(ApiResponse<DigitalAgreementDto>.Success(updated, $"Agreement updated to v{updated.VersionNumber}."));
    }

    [HttpGet("{agreementId:guid}/pdf")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Download authorized PDF copy of the rental agreement with embedded QR code")]
    public async Task<IActionResult> DownloadPdf([FromRoute] Guid agreementId, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var baseUrl = ResolveFrontendBaseUrl();
        var pdf = await _agreementService.GenerateAgreementPdfAsync(agreementId, User.GetUserId(), User.IsInRole("SuperAdmin"), baseUrl, ct);
        if (pdf == null) return NotFound(ApiResponse<object>.Failure("Rental agreement not found."));
        return File(pdf, "application/pdf", $"StaySpace-Agreement-{agreementId:N}.pdf");
    }

    [HttpGet("{agreementId:guid}/qr")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get QR verification PNG image for an authorized agreement")]
    public async Task<IActionResult> GetQrPng([FromRoute] Guid agreementId, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var baseUrl = ResolveFrontendBaseUrl();
        var png = await _agreementService.GenerateQrCodePngAsync(agreementId, User.GetUserId(), User.IsInRole("SuperAdmin"), baseUrl, ct);
        if (png == null) return NotFound(ApiResponse<object>.Failure("Rental agreement not found."));
        return File(png, "image/png");
    }

    [HttpGet("verify/{code}")]
    [AllowAnonymous]
    [EnableRateLimiting("AgreementVerify")]
    [SwaggerOperation(Summary = "Public sanitized QR verification endpoint (zero PII, zero private documents)")]
    public async Task<IActionResult> PublicVerify([FromRoute] string code, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var result = await _agreementService.VerifyAgreementByQrCodeAsync(code, ct);
        if (result == null)
            return NotFound(ApiResponse<object>.Failure("Agreement verification code is invalid or not found."));
        return Ok(ApiResponse<PublicAgreementVerificationDto>.Success(result));
    }

    [HttpPost("{agreementId:guid}/otp/request")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [EnableRateLimiting("AgreementOtp")]
    [SwaggerOperation(Summary = "Request Email OTP to confirm digital agreement signature (60s cooldown, SHA-256 hashed)")]
    public async Task<IActionResult> RequestOtp([FromRoute] Guid agreementId, CancellationToken ct)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var res = await _agreementService.RequestSigningOtpAsync(agreementId, User.GetUserId(), ip, ct);
        return Ok(ApiResponse<RequestAgreementOtpResponseDto>.Success(res, "Signing OTP issued."));
    }

    [HttpPost("{agreementId:guid}/otp/verify")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [EnableRateLimiting("AgreementOtp")]
    [SwaggerOperation(Summary = "Verify Email OTP and record digital signature confirmation with document hash consistency")]
    public async Task<IActionResult> VerifyOtpAndSign(
        [FromRoute] Guid agreementId,
        [FromBody] VerifyAgreementOtpDto dto,
        CancellationToken ct)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var signed = await _agreementService.VerifyOtpAndSignAsync(agreementId, User.GetUserId(), dto, ip, ct);
        return Ok(ApiResponse<DigitalAgreementDto>.Success(signed, $"Signature confirmed. Agreement status: {signed.Status}."));
    }

    [HttpPost("{agreementId:guid}/cancel")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Cancel or revoke a rental agreement with audit log")]
    public async Task<IActionResult> Cancel(
        [FromRoute] Guid agreementId,
        [FromBody] UpdateAgreementStatusDto? dto,
        CancellationToken ct)
    {
        var updated = await _agreementService.CancelOrRevokeAsync(
            agreementId,
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            User.IsInRole("SuperAdmin"),
            dto?.Reason,
            ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Rental agreement not found."));
        return Ok(ApiResponse<DigitalAgreementDto>.Success(updated, "Rental agreement cancelled/revoked."));
    }

    private string ResolveFrontendBaseUrl()
        => _config["SslCommerz:DefaultFrontendUrl"]
           ?? "https://staysafe-bd.vercel.app";
}
