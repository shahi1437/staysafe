using StaySpace.Application.Features.Properties.DTOs;

namespace StaySpace.Application.Features.Properties.Services;

public interface IPropertyService
{
    Task<PropertyDetailsDto?> GetPropertyByIdAsync(Guid id, CancellationToken ct = default);
    Task<List<PropertyDetailsDto>> GetOwnerPropertiesAsync(Guid ownerId, CancellationToken ct = default);
    Task<Guid> CreatePropertyAsync(Guid ownerId, CreatePropertyDto dto, CancellationToken ct = default);
    Task<bool> TogglePropertyStatusAsync(Guid propertyId, Guid ownerId, CancellationToken ct = default);
}

