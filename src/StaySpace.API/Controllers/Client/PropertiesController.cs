using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Application.Features.Properties.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class PropertiesController : ControllerBase
{
    private readonly IPropertyService _propertyService;

    public PropertiesController(IPropertyService propertyService)
    {
        _propertyService = propertyService;
    }

    [HttpGet("{id}")]
    [SwaggerOperation(Summary = "Get detailed property specs, photos, amenities, and room/bed availability")]
    [ProducesResponseType(typeof(ApiResponse<PropertyDetailsDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById([FromRoute] Guid id, CancellationToken ct)
    {
        var property = await _propertyService.GetPropertyByIdAsync(id, ct);
        if (property == null)
            return NotFound(ApiResponse<object>.Failure("Property not found."));

        return Ok(ApiResponse<PropertyDetailsDto>.Success(property));
    }

    [HttpGet("owner/{ownerId}")]
    [SwaggerOperation(Summary = "Get all properties listed by a specific owner")]
    [ProducesResponseType(typeof(ApiResponse<List<PropertyDetailsDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerProperties([FromRoute] Guid ownerId, CancellationToken ct)
    {
        var properties = await _propertyService.GetOwnerPropertiesAsync(ownerId, ct);
        return Ok(ApiResponse<List<PropertyDetailsDto>>.Success(properties));
    }

    [HttpPost]
    [SwaggerOperation(Summary = "Add and publish a new property listing with units and amenities")]
    [ProducesResponseType(typeof(ApiResponse<Guid>), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateProperty([FromQuery] Guid ownerId, [FromBody] CreatePropertyDto dto, CancellationToken ct)
    {
        var propertyId = await _propertyService.CreatePropertyAsync(ownerId, dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = propertyId }, ApiResponse<Guid>.Success(propertyId, "Property created successfully."));
    }

    [HttpPatch("{id}/toggle-status")]
    [SwaggerOperation(Summary = "Toggle property active/hidden status")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ToggleStatus([FromRoute] Guid id, [FromQuery] Guid ownerId, CancellationToken ct)
    {
        var result = await _propertyService.TogglePropertyStatusAsync(id, ownerId, ct);
        return Ok(ApiResponse<bool>.Success(result, "Property status updated."));
    }
}

