using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/vacate-notices")]
[Produces("application/json")]
public class AdminVacateNoticesController : ControllerBase
{
    private readonly IVacateNoticeService _vacateService;
    private readonly IBillingService _billingService;

    public AdminVacateNoticesController(IVacateNoticeService vacateService, IBillingService billingService)
    {
        _vacateService = vacateService;
        _billingService = billingService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "List all tenant leave forms for upcoming vacancy re-listing oversight")]
    public async Task<IActionResult> GetAll([FromQuery] string? status = null, CancellationToken ct = default)
    {
        var list = await _vacateService.GetAllForAdminAsync(status, ct);
        return Ok(list);
    }

    [HttpPost("{id}/publish-ad")]
    [SwaggerOperation(Summary = "Publish a live site advertisement directly from a tenant's 1-month leave notice")]
    public async Task<IActionResult> PublishVacancyAd([FromRoute] Guid id, [FromBody] PublishVacateAdDto? dto = null, CancellationToken ct = default)
    {
        var updated = await _vacateService.PublishVacateAdByAdminAsync(
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            id,
            dto ?? new PublishVacateAdDto(),
            ct);
        return Ok(new
        {
            success = true,
            message = "Vacancy advertisement published live on StaySpace!",
            notice = updated
        });
    }

    [HttpPost("{id}/complete")]
    [SwaggerOperation(Summary = "Mark tenant vacate notice handover complete")]
    public async Task<IActionResult> MarkCompleted([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _vacateService.MarkCompletedAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(new { message = "Vacate notice not found." });
        return Ok(new { success = true, message = "Vacate notice marked as completed." });
    }

    [HttpPost("trigger-rent-alerts")]
    [SwaggerOperation(Summary = "Run or simulate the 1st-5th monthly rent due alert cycle across all active tenants")]
    public async Task<IActionResult> TriggerRentAlerts([FromQuery] bool simulateWindow = false, CancellationToken ct = default)
    {
        var res = await _billingService.EnsureMonthlyRentCycleAndAlertsAsync(null, null, simulateWindow, null, ct);
        return Ok(new
        {
            success = true,
            message = $"Processed {res.CycleLabel}: {res.InvoicesGenerated} invoice(s) generated, {res.NotificationsSent} tenant rent alert(s) dispatched.",
            result = res
        });
    }
}
