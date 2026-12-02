using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Application.Features.Properties.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class PropertiesController : ControllerBase
{
    private const long MaxImageBytes = 3 * 1024 * 1024; // SRS DR-1: 3 MB max
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
        { ".jpg", ".jpeg", ".png", ".webp" };
    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
        { "image/jpeg", "image/png", "image/webp" };

    private readonly IPropertyService _propertyService;
    private readonly IWebHostEnvironment _env;

    public PropertiesController(IPropertyService propertyService, IWebHostEnvironment env)
    {
        _propertyService = propertyService;
        _env = env;
    }

    [HttpGet("{id}")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "Get detailed property specs, photos, amenities, and room/bed availability")]
    [ProducesResponseType(typeof(ApiResponse<PropertyDetailsDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById([FromRoute] Guid id, CancellationToken ct)
    {
        Guid? viewerId = null;
        if (User.Identity?.IsAuthenticated == true)
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("nameid");
            if (Guid.TryParse(idStr, out var parsed)) viewerId = parsed;
        }
        var isAdmin = User.IsInRole("SuperAdmin");

        var property = await _propertyService.GetPropertyByIdAsync(id, viewerId, isAdmin, ct);
        if (property == null)
            return NotFound(ApiResponse<object>.Failure("Property not found."));

        return Ok(ApiResponse<PropertyDetailsDto>.Success(property));
    }

    [HttpGet("owner/{ownerId}")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get all properties listed by the authenticated owner")]
    [ProducesResponseType(typeof(ApiResponse<List<PropertyDetailsDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerProperties([FromRoute] Guid ownerId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(ownerId))
            return Forbid();

        var properties = await _propertyService.GetOwnerPropertiesAsync(ownerId, ct);
        return Ok(ApiResponse<List<PropertyDetailsDto>>.Success(properties));
    }

    [HttpPost]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Add and submit a new property listing for moderation")]
    [ProducesResponseType(typeof(ApiResponse<Guid>), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateProperty([FromBody] CreatePropertyDto dto, [FromQuery] Guid? ownerId = null, CancellationToken ct = default)
    {
        var currentOwnerId = User.GetUserId();
        var propertyId = await _propertyService.CreatePropertyAsync(currentOwnerId, dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = propertyId }, ApiResponse<Guid>.Success(propertyId, "Property submitted for admin approval."));
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Edit and update an existing property listing")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateProperty([FromRoute] Guid id, [FromBody] CreatePropertyDto dto, CancellationToken ct = default)
    {
        var actorId = User.GetUserId();
        var isAdmin = User.IsInRole("SuperAdmin");
        var result = await _propertyService.UpdatePropertyAsync(id, actorId, dto, isAdmin, ct);
        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Property not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, "Property updated successfully."));
    }

    [HttpPost("upload-image")]
    [Authorize]
    [RequestSizeLimit(MaxImageBytes + 1024 * 64)]
    [SwaggerOperation(Summary = "Upload property or document image (strict max 3 MB, JPG/PNG/WebP per SRS DR-1)")]
    public async Task<IActionResult> UploadImage(IFormFile file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(ApiResponse<object>.Failure("No image file provided."));

        if (file.Length > MaxImageBytes)
            return BadRequest(ApiResponse<object>.Failure("Image exceeds maximum allowed size of 3 MB (SRS DR-1)."));

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType))
            return BadRequest(ApiResponse<object>.Failure("Invalid file format. Only JPG, PNG, and WebP images are permitted."));

        var webRoot = string.IsNullOrWhiteSpace(_env.WebRootPath)
            ? Path.Combine(_env.ContentRootPath, "wwwroot")
            : _env.WebRootPath;

        var uploadDir = Path.Combine(webRoot, "uploads", "properties");
        Directory.CreateDirectory(uploadDir);

        var fileName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(uploadDir, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream, ct);

        return Ok(ApiResponse<object>.Success(new
        {
            url = $"/uploads/properties/{fileName}",
            fileName,
            sizeBytes = file.Length,
            contentType = file.ContentType
        }, "Image uploaded cleanly (<= 3 MB)."));
    }

    [HttpPatch("{id}/toggle-status")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Toggle property active/hidden status")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ToggleStatus([FromRoute] Guid id, [FromQuery] Guid? ownerId = null, CancellationToken ct = default)
    {
        var currentOwnerId = User.GetUserId();
        var result = await _propertyService.TogglePropertyStatusAsync(id, currentOwnerId, ct);
        if (!result)
            return NotFound(ApiResponse<object>.Failure("Property not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, "Property status updated."));
    }

    [HttpPatch("seats/{seatId}/status")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Update bed/seat allocation status from owner allocation matrix")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateSeatStatus([FromRoute] Guid seatId, [FromQuery] SeatStatus status, CancellationToken ct = default)
    {
        var actorId = User.GetUserId();
        var isAdmin = User.IsInRole("SuperAdmin");
        var result = await _propertyService.UpdateSeatStatusAsync(seatId, actorId, status, isAdmin, ct);
        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Seat not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, $"Seat status updated to {status}."));
    }
}
