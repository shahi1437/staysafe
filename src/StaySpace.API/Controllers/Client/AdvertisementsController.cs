using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Marketplace.DTOs;
using StaySpace.Application.Features.Marketplace.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class AdvertisementsController : ControllerBase
{
    private readonly IAdvertisementService _adService;

    public AdvertisementsController(IAdvertisementService adService)
    {
        _adService = adService;
    }

    [HttpGet("public")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "Get active approved property advertisements ranked by Boost priority")]
    public async Task<IActionResult> GetPublic(CancellationToken ct)
    {
        var ads = await _adService.GetPublicAdvertisementsAsync(ct);
        return Ok(ApiResponse<List<AdvertisementDto>>.Success(ads));
    }

    [HttpGet("owner/me")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get all advertisements created by the authenticated owner")]
    public async Task<IActionResult> GetMyAds(CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var ads = await _adService.GetOwnerAdvertisementsAsync(ownerId, ct);
        return Ok(ApiResponse<List<AdvertisementDto>>.Success(ads));
    }

    [HttpPost]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Create an advertisement with rent, utility bills, deposit, terms, and duration")]
    public async Task<IActionResult> Create([FromBody] CreateAdvertisementDto dto, CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var id = await _adService.CreateAdvertisementAsync(ownerId, dto, ct);
        return Ok(ApiResponse<Guid>.Success(id, "Advertisement created and submitted for moderation."));
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Edit an advertisement")]
    public async Task<IActionResult> Update([FromRoute] Guid id, [FromBody] CreateAdvertisementDto dto, CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var ok = await _adService.UpdateAdvertisementAsync(id, ownerId, dto, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Advertisement not found or access denied."));
        return Ok(ApiResponse<bool>.Success(ok, "Advertisement updated."));
    }

    [HttpPost("{id}/extend")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Extend advertisement duration by additional days")]
    public async Task<IActionResult> Extend([FromRoute] Guid id, [FromBody] ExtendAdvertisementDto dto, CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var updated = await _adService.ExtendAdvertisementAsync(id, ownerId, dto, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Advertisement not found."));
        return Ok(ApiResponse<AdvertisementDto>.Success(updated, $"Extended advertisement by {dto.AdditionalDays} days."));
    }

    [HttpPost("{id}/boost")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Create pending boost order to pay via Payment Gateway")]
    public async Task<IActionResult> CreateBoostOrder([FromRoute] Guid id, [FromBody] CreateBoostDto dto, CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var boostId = await _adService.CreatePendingBoostAsync(id, ownerId, dto, ct);
        return Ok(ApiResponse<Guid>.Success(boostId, "Boost order created. Complete payment via gateway to activate."));
    }

    [HttpPost("{id}/remove")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Remove advertisement early and automatically compute pro-rata refund for unused days")]
    public async Task<IActionResult> Remove([FromRoute] Guid id, [FromBody] RemoveAdvertisementDto? dto = null, CancellationToken ct = default)
    {
        var ownerId = User.GetUserId();
        var refund = await _adService.RemoveAdvertisementAndCalculateRefundAsync(id, ownerId, dto ?? new RemoveAdvertisementDto(), ct);
        if (refund == null) return NotFound(ApiResponse<object>.Failure("Advertisement not found."));
        return Ok(ApiResponse<RefundDto>.Success(refund, $"Advertisement removed. Refund computed: ৳{refund.RefundAmount:N2}."));
    }

    [HttpGet("payments/my")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get advertisement payment ledger for the authenticated owner")]
    public async Task<IActionResult> GetMyPayments(CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var list = await _adService.GetPaymentsAsync(ownerId, ct);
        return Ok(ApiResponse<List<AdvertisementPaymentDto>>.Success(list));
    }

    [HttpGet("refunds/my")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get pro-rata advertisement refunds for the authenticated owner")]
    public async Task<IActionResult> GetMyRefunds(CancellationToken ct)
    {
        var ownerId = User.GetUserId();
        var list = await _adService.GetRefundsAsync(ownerId, ct);
        return Ok(ApiResponse<List<RefundDto>>.Success(list));
    }
}
