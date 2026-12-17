using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/manual-payments")]
public class ManualPaymentsController : ControllerBase
{
    private readonly ManualPaymentService _service;
    public ManualPaymentsController(ManualPaymentService service) => _service = service;

    [HttpGet("invoice/{invoiceId:guid}")]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> ForInvoice(Guid invoiceId, CancellationToken ct) =>
        Ok(ApiResponse<ManualPaymentInfoDto>.Success(await _service.GetForInvoiceAsync(User.GetUserId(), invoiceId, ct)));

    [HttpPost]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> Submit([FromBody] SubmitManualPaymentDto dto, CancellationToken ct)
    {
        await _service.SubmitAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpGet("owner")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> ForOwner(CancellationToken ct) =>
        Ok(ApiResponse<List<ManualPaymentDto>>.Success(await _service.GetPendingForOwnerAsync(User.GetUserId(), ct)));

    [HttpPost("{id:guid}/confirm")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Confirm(Guid id, CancellationToken ct)
    {
        await _service.ConfirmAsync(User.GetUserId(), id, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPost("{id:guid}/reject")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Reject(Guid id, [FromBody] RejectManualPaymentDto dto, CancellationToken ct)
    {
        await _service.RejectAsync(User.GetUserId(), id, dto.Reason, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}

[ApiController]
[Authorize]
[Route("api/v1/client/listing-trust")]
public class ListingTrustController : ControllerBase
{
    private readonly ListingTrustService _service;
    public ListingTrustController(ListingTrustService service) => _service = service;

    [HttpPost("report")]
    [EnableRateLimiting("maps")]
    public async Task<IActionResult> Report([FromBody] ReportListingDto dto, CancellationToken ct)
    {
        await _service.ReportAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPost("{propertyId:guid}/still-available")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    public async Task<IActionResult> StillAvailable(Guid propertyId, CancellationToken ct)
    {
        await _service.ConfirmAvailableAsync(User.GetUserId(), propertyId, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpGet("tenancy-invites")]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> Invites(CancellationToken ct) =>
        Ok(ApiResponse<List<TenancyInviteDto>>.Success(await _service.GetInvitesAsync(User.GetUserId(), ct)));

    [HttpPost("tenancy-invites/{id:guid}/{answer:regex(^(accept|decline)$)}")]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> Answer(Guid id, string answer, CancellationToken ct)
    {
        await _service.AnswerInviteAsync(User.GetUserId(), id, answer == "accept", ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}

[ApiController]
[Authorize(Roles = "Seeker,Tenant,Owner")]
[Route("api/v1/client/messes")]
public class MessesController : ControllerBase
{
    private readonly MessService _service;
    public MessesController(MessService service) => _service = service;

    private IActionResult Done() => Ok(ApiResponse<bool>.Success(true));

    [HttpGet]
    public async Task<IActionResult> Mine(CancellationToken ct) =>
        Ok(ApiResponse<List<MessListItemDto>>.Success(await _service.GetMineAsync(User.GetUserId(), ct)));

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateMessDto dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.CreateAsync(User.GetUserId(), dto, ct)));

    [HttpPost("join")]
    [EnableRateLimiting("maps")]
    public async Task<IActionResult> Join([FromBody] JoinMessDto dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.JoinAsync(User.GetUserId(), dto, ct)));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Month(Guid id, [FromQuery] string? month, CancellationToken ct) =>
        Ok(ApiResponse<MessMonthDto>.Success(await _service.GetMonthAsync(User.GetUserId(), id, month, ct)));

    [HttpPost("{id:guid}/members")]
    public async Task<IActionResult> AddMember(Guid id, [FromBody] AddMessMemberDto dto, CancellationToken ct)
    {
        await _service.AddMemberAsync(User.GetUserId(), id, dto, ct);
        return Done();
    }

    [HttpDelete("{id:guid}/members/{memberId:guid}")]
    public async Task<IActionResult> RemoveMember(Guid id, Guid memberId, CancellationToken ct)
    {
        await _service.RemoveMemberAsync(User.GetUserId(), id, memberId, ct);
        return Done();
    }

    [HttpPut("{id:guid}/duty")]
    public async Task<IActionResult> SetDuty(Guid id, [FromBody] MessDutyInput dto, CancellationToken ct)
    {
        await _service.SetDutyAsync(User.GetUserId(), id, dto, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPut("{id:guid}/cutoff")]
    public async Task<IActionResult> SetCutoff(Guid id, [FromBody] MessCutoffInput dto, CancellationToken ct)
    {
        await _service.SetCutoffAsync(User.GetUserId(), id, dto.Hour, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPut("{id:guid}/meals")]
    public async Task<IActionResult> SetMeal(Guid id, [FromBody] SetMessMealDto dto, CancellationToken ct)
    {
        await _service.SetMealAsync(User.GetUserId(), id, dto, ct);
        return Done();
    }

    [HttpPost("{id:guid}/entries")]
    public async Task<IActionResult> AddEntry(Guid id, [FromBody] AddMessEntryDto dto, CancellationToken ct)
    {
        await _service.AddEntryAsync(User.GetUserId(), id, dto, ct);
        return Done();
    }

    [HttpDelete("{id:guid}/entries/{entryId:guid}")]
    public async Task<IActionResult> DeleteEntry(Guid id, Guid entryId, CancellationToken ct)
    {
        await _service.DeleteEntryAsync(User.GetUserId(), id, entryId, ct);
        return Done();
    }

    [HttpPost("{id:guid}/new-code")]
    public async Task<IActionResult> NewCode(Guid id, CancellationToken ct) =>
        Ok(ApiResponse<string>.Success(await _service.RenewCodeAsync(User.GetUserId(), id, ct)));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _service.DeleteMessAsync(User.GetUserId(), id, ct);
        return Done();
    }
}
