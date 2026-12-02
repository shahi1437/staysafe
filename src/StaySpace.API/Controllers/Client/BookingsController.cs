using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class BookingsController : ControllerBase
{
    private readonly IBookingService _bookingService;

    public BookingsController(IBookingService bookingService)
    {
        _bookingService = bookingService;
    }

    [HttpPost]
    [Authorize(Roles = "Seeker,Tenant")]
    [SwaggerOperation(Summary = "Submit a booking request for a room or seat (Seeker/Tenant only)")]
    [ProducesResponseType(typeof(ApiResponse<Guid>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CreateBooking([FromBody] CreateBookingDto dto, [FromQuery] Guid? seekerId = null, CancellationToken ct = default)
    {
        var currentSeekerId = User.GetUserId();
        var id = await _bookingService.CreateBookingRequestAsync(currentSeekerId, dto, ct);
        return Ok(ApiResponse<Guid>.Success(id, "Booking request submitted successfully."));
    }

    [HttpGet("tenant/{tenantId}")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Get booking requests submitted by the authenticated tenant/seeker")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTenantBookings([FromRoute] Guid tenantId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(tenantId))
            return Forbid();

        var bookings = await _bookingService.GetTenantBookingsAsync(tenantId, ct);
        return Ok(ApiResponse<List<BookingSummaryDto>>.Success(bookings));
    }

    [HttpGet("owner/{ownerId}")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get booking applications received by the authenticated property owner")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerBookings([FromRoute] Guid ownerId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(ownerId))
            return Forbid();

        var bookings = await _bookingService.GetOwnerBookingsAsync(ownerId, ct);
        return Ok(ApiResponse<List<BookingSummaryDto>>.Success(bookings));
    }

    [HttpPatch("{id}/status")]
    [Authorize(Roles = "Owner,Seeker,Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Approve, reject, or cancel a booking request")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateStatus(
        [FromRoute] Guid id,
        [FromQuery] BookingStatus status,
        [FromQuery] Guid? ownerId = null,
        CancellationToken ct = default)
    {
        var actorId = User.GetUserId();
        var isAdmin = User.IsInRole("SuperAdmin");
        var result = await _bookingService.UpdateBookingStatusAsync(id, actorId, status, isAdmin, ct);
        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Booking not found or action not permitted."));

        return Ok(ApiResponse<bool>.Success(result, $"Booking marked as {status}."));
    }

    [HttpPost("{id}/check-in")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Execute tenant check-in, assign seat/room, and generate digital agreement")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CheckIn([FromRoute] Guid id, [FromQuery] Guid? ownerId = null, CancellationToken ct = default)
    {
        var currentOwnerId = User.GetUserId();
        var result = await _bookingService.CheckInTenantAsync(id, currentOwnerId, ct);
        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Booking not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, "Tenant checked in and Tenancy Agreement generated."));
    }
}
