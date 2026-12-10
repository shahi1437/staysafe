using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/roadmap")]
[Produces("application/json")]
public class AdminRoadmapController : ControllerBase
{
    private readonly IDepositDisputeService _deposit;
    private readonly IRoadmapInsightsService _insights;
    private readonly IGrowthAndPrivacyService _growth;

    public AdminRoadmapController(
        IDepositDisputeService deposit,
        IRoadmapInsightsService insights,
        IGrowthAndPrivacyService growth)
    {
        _deposit = deposit;
        _insights = insights;
        _growth = growth;
    }

    [HttpGet("disputes")]
    [SwaggerOperation(Summary = "List deposit disputes for SuperAdmin mediation")]
    public async Task<IActionResult> GetDisputes([FromQuery] string? status = null, CancellationToken ct = default)
        => Ok(ApiResponse<List<DepositDisputeDto>>.Success(await _deposit.GetAdminDisputesAsync(status, ct)));

    [HttpPost("disputes/{disputeId:guid}/resolve")]
    [SwaggerOperation(Summary = "Resolve a deposit dispute with audit mediation note")]
    public async Task<IActionResult> ResolveDispute([FromRoute] Guid disputeId, [FromBody] ResolveDepositDisputeDto dto, CancellationToken ct)
    {
        var res = await _deposit.ResolveDisputeAsync(disputeId, dto, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        if (res == null) return NotFound(ApiResponse<object>.Failure("Dispute not found."));
        return Ok(ApiResponse<DepositDisputeDto>.Success(res, "Deposit dispute resolved."));
    }

    [HttpGet("scam-review-queue")]
    [SwaggerOperation(Summary = "Analyze active listings for explainable scam risk indicators (moderation queue only — never auto-rejects)")]
    public async Task<IActionResult> GetScamQueue(CancellationToken ct)
        => Ok(ApiResponse<List<ScamRiskReportDto>>.Success(await _insights.AnalyzeListingsForScamRiskAsync(ct)));

    [HttpPost("properties/bulk-moderate")]
    [SwaggerOperation(Summary = "Bulk approve or reject up to 50 properties with SuperAdmin authorization and audit log")]
    public async Task<IActionResult> BulkModerate([FromBody] BulkModeratePropertiesDto dto, CancellationToken ct)
    {
        var result = await _growth.BulkModeratePropertiesAsync(dto, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        return Ok(ApiResponse<BulkModerationResultDto>.Success(result, $"{result.Action} applied to {result.UpdatedCount} properties."));
    }

    [HttpGet("reports/properties.csv")]
    [SwaggerOperation(Summary = "Export sanitized properties CSV report with optional status/date filters and audit log")]
    public async Task<IActionResult> ExportPropertiesCsv(
        [FromQuery] string? status = null,
        [FromQuery] DateTime? fromUtc = null,
        [FromQuery] DateTime? toUtc = null,
        CancellationToken ct = default)
    {
        Response.Headers.CacheControl = "no-store";
        var csv = await _growth.ExportPropertiesCsvForAdminAsync(status, fromUtc, toUtc, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        return File(Encoding.UTF8.GetBytes(csv), "text/csv", $"stayspace-properties-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    [HttpGet("reports/properties.xlsx")]
    [SwaggerOperation(Summary = "Export genuine Excel (.xlsx) properties report with status/date filters, formula neutralization & audit log")]
    public async Task<IActionResult> ExportPropertiesXlsx(
        [FromQuery] string? status = null,
        [FromQuery] DateTime? fromUtc = null,
        [FromQuery] DateTime? toUtc = null,
        CancellationToken ct = default)
    {
        Response.Headers.CacheControl = "no-store";
        var xlsx = await _growth.ExportPropertiesXlsxForAdminAsync(status, fromUtc, toUtc, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        return File(
            xlsx,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"stayspace-properties-{DateTime.UtcNow:yyyyMMdd}.xlsx");
    }
}
