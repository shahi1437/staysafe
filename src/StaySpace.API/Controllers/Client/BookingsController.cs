using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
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
    [SwaggerOperation(Summary = "Submit a booking request for a room or seat")]
    [ProducesResponseType(typeof(ApiResponse<Guid>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CreateBooking([FromQuery] Guid seekerId, [FromBody] CreateBookingDto dto, CancellationToken ct)
    {
        var id = await _bookingService.CreateBookingRequestAsync(seekerId, dto, ct);
        return Ok(ApiResponse<Guid>.Success(id, "Booking request submitted successfully."));
    }

    [HttpGet("tenant/{tenantId}")]
    [SwaggerOperation(Summary = "Get booking requests submitted by a tenant")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTenantBookings([FromRoute] Guid tenantId, CancellationToken ct)
    {
        var bookings = await _bookingService.GetTenantBookingsAsync(tenantId, ct);
        return Ok(ApiResponse<List<BookingSummaryDto>>.Success(bookings));
    }

    [HttpGet("owner/{ownerId}")]
    [SwaggerOperation(Summary = "Get booking applications received by property owner")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerBookings([FromRoute] Guid ownerId, CancellationToken ct)
    {
        var bookings = await _bookingService.GetOwnerBookingsAsync(ownerId, ct);
        return Ok(ApiResponse<List<BookingSummaryDto>>.Success(bookings));
    }

    [HttpPatch("{id}/status")]
    [SwaggerOperation(Summary = "Approve or reject a booking request")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateStatus([FromRoute] Guid id, [FromQuery] Guid ownerId, [FromQuery] BookingStatus status, CancellationToken ct)
    {
        var result = await _bookingService.UpdateBookingStatusAsync(id, ownerId, status, ct);
        return Ok(ApiResponse<bool>.Success(result, $"Booking marked as {status}."));
    }

    [HttpPost("{id}/check-in")]
    [SwaggerOperation(Summary = "Execute tenant check-in, assign seat/room, and generate digital agreement")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CheckIn([FromRoute] Guid id, [FromQuery] Guid ownerId, CancellationToken ct)
    {
        var result = await _bookingService.CheckInTenantAsync(id, ownerId, ct);
        return Ok(ApiResponse<bool>.Success(result, "Tenant checked in and Tenancy Agreement generated."));
    }
}

