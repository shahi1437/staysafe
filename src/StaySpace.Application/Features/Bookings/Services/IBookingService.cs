using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Bookings.Services;

public interface IBookingService
{
    Task<Guid> CreateBookingRequestAsync(Guid seekerId, CreateBookingDto dto, CancellationToken ct = default);
    Task<List<BookingSummaryDto>> GetTenantBookingsAsync(Guid tenantId, CancellationToken ct = default);
    Task<List<BookingSummaryDto>> GetOwnerBookingsAsync(Guid ownerId, CancellationToken ct = default);
    Task<bool> UpdateBookingStatusAsync(Guid bookingId, Guid actorId, BookingStatus newStatus, bool isAdmin = false, CancellationToken ct = default);
    Task<int> ExpireUnansweredRequestsAsync(CancellationToken ct = default);
    Task<bool> CheckInTenantAsync(Guid bookingId, Guid ownerId, CancellationToken ct = default);
}

