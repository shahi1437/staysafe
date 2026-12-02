using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Marketplace.DTOs;
using StaySpace.Application.Features.Marketplace.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/advertisements")]
[Produces("application/json")]
public class AdminAdsController : ControllerBase
{
    private readonly IAdvertisementService _adService;

    public AdminAdsController(IAdvertisementService adService)
    {
        _adService = adService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "List all advertisements for moderation and boost oversight")]
    public async Task<IActionResult> GetAllAds(CancellationToken ct)
    {
        var list = await _adService.GetAllAdvertisementsForAdminAsync(ct);
        return Ok(list);
    }

    [HttpPost("{id}/approve")]
    [SwaggerOperation(Summary = "Approve and publish a property advertisement")]
    public async Task<IActionResult> Approve([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _adService.ModerateAdvertisementAsync(id, true, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        if (!ok) return NotFound(new { message = "Advertisement not found." });
        return Ok(new { success = true, message = "Advertisement approved and active." });
    }

    [HttpPost("{id}/reject")]
    [SwaggerOperation(Summary = "Reject an advertisement")]
    public async Task<IActionResult> Reject([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _adService.ModerateAdvertisementAsync(id, false, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        if (!ok) return NotFound(new { message = "Advertisement not found." });
        return Ok(new { success = true, message = "Advertisement rejected." });
    }

    [HttpGet("payments")]
    [SwaggerOperation(Summary = "List all advertisement publish/boost transactions")]
    public async Task<IActionResult> GetAllPayments(CancellationToken ct)
    {
        var list = await _adService.GetPaymentsAsync(null, ct);
        return Ok(list);
    }

    [HttpGet("refunds")]
    [SwaggerOperation(Summary = "List all advertisement refund requests")]
    public async Task<IActionResult> GetAllRefunds(CancellationToken ct)
    {
        var list = await _adService.GetRefundsAsync(null, ct);
        return Ok(list);
    }

    [HttpPost("refunds/{refundId}/process")]
    [SwaggerOperation(Summary = "Process or reject an owner advertisement refund request")]
    public async Task<IActionResult> ProcessRefund([FromRoute] Guid refundId, [FromBody] ProcessRefundDto dto, CancellationToken ct)
    {
        var ok = await _adService.ProcessRefundAsync(refundId, dto, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        if (!ok) return NotFound(new { message = "Refund record not found." });
        return Ok(new { success = true, message = $"Refund marked as {dto.Status}." });
    }
}
