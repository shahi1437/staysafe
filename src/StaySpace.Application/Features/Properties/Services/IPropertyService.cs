using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.Services;

public interface IPropertyService
{
    Task<PropertyDetailsDto?> GetPropertyByIdAsync(Guid id, Guid? viewerId = null, bool isAdmin = false, CancellationToken ct = default);
    Task<List<PropertyDetailsDto>> GetOwnerPropertiesAsync(Guid ownerId, CancellationToken ct = default);
    Task<Guid> CreatePropertyAsync(Guid ownerId, CreatePropertyDto dto, CancellationToken ct = default);
    Task<bool> UpdatePropertyAsync(Guid propertyId, Guid actorId, CreatePropertyDto dto, bool isAdmin = false, CancellationToken ct = default);
    Task<bool> TogglePropertyStatusAsync(Guid propertyId, Guid ownerId, CancellationToken ct = default);
    Task<bool> UpdateSeatStatusAsync(Guid seatId, Guid actorId, SeatStatus newStatus, bool isAdmin = false, CancellationToken ct = default);
}
