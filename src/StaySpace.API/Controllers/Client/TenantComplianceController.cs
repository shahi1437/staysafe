using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/tenant-compliance")]
[Produces("application/json")]
public class TenantComplianceController : ControllerBase
{
    private const long MaxDocumentBytes = 3 * 1024 * 1024;
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase) { ".jpg", ".jpeg", ".png", ".webp" };
    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase) { "image/jpeg", "image/jpg", "image/png", "image/webp" };

    private readonly ITenantComplianceService _service;
    private readonly IWebHostEnvironment _env;

    public TenantComplianceController(ITenantComplianceService service, IWebHostEnvironment env)
    {
        _service = service;
        _env = env;
    }

    [HttpGet("me")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Get authenticated tenant profile, NID documents, and residency history")]
    public async Task<IActionResult> GetMe(CancellationToken ct)
    {
        var data = await _service.GetMyComplianceAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<TenantComplianceDto>.Success(data));
    }

    [HttpPut("profile")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Update tenant NID number, permanent address, and emergency contact")]
    public async Task<IActionResult> UpsertProfile([FromBody] UpsertTenantProfileDto dto, CancellationToken ct)
    {
        var updated = await _service.UpsertMyProfileAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<TenantProfileDto>.Success(updated, "Tenant NID profile saved & queued for verification."));
    }

    [HttpPost("upload-document")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [RequestSizeLimit(MaxDocumentBytes + 1024 * 64)]
    [SwaggerOperation(Summary = "Upload tenant NID / ID document image (max 3 MB, JPG/PNG/WebP)")]
    public async Task<IActionResult> UploadDocument(IFormFile file, CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(ApiResponse<object>.Failure("No image file provided."));

        if (file.Length > MaxDocumentBytes)
            return BadRequest(ApiResponse<object>.Failure("Document image exceeds maximum 3 MB limit."));

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType))
            return BadRequest(ApiResponse<object>.Failure("Invalid format. Only JPG, PNG, and WebP images are permitted."));

        var webRoot = string.IsNullOrWhiteSpace(_env.WebRootPath)
            ? Path.Combine(_env.ContentRootPath, "wwwroot")
            : _env.WebRootPath;

        var uploadDir = Path.Combine(webRoot, "uploads", "documents");
        Directory.CreateDirectory(uploadDir);

        var fileName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(uploadDir, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream, ct);

        return Ok(ApiResponse<object>.Success(new
        {
            url = $"/uploads/documents/{fileName}",
            fileName,
            sizeBytes = file.Length
        }, "Document image uploaded cleanly."));
    }

    [HttpPost("documents")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Attach uploaded NID Front/Back/Student ID document metadata")]
    public async Task<IActionResult> AddDocument([FromBody] AddTenantDocumentDto dto, CancellationToken ct)
    {
        var created = await _service.AddMyDocumentAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<TenantDocumentDto>.Success(created, "Document attached for verification."));
    }

    [HttpDelete("documents/{docId}")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Remove an uploaded document record")]
    public async Task<IActionResult> DeleteDocument([FromRoute] Guid docId, CancellationToken ct)
    {
        var ok = await _service.DeleteMyDocumentAsync(User.GetUserId(), docId, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Document not found."));
        return Ok(ApiResponse<bool>.Success(true, "Document deleted."));
    }

    [HttpGet("owner/tenants")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "List current and previous tenant occupancy history across owner properties")]
    public async Task<IActionResult> GetOwnerTenants(CancellationToken ct)
    {
        var list = await _service.GetOwnerTenantsAndHistoryAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<TenantOccupancyHistoryDto>>.Success(list));
    }

    [HttpPost("owner/check-in")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Manually check in a tenant with NID info and optionally allocate a seat")]
    public async Task<IActionResult> OwnerCheckIn([FromBody] OwnerCheckInTenantDto dto, CancellationToken ct)
    {
        var record = await _service.OwnerManualCheckInAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<TenantOccupancyHistoryDto>.Success(record, "Tenant checked in and recorded cleanly."));
    }

    [HttpPost("owner/tenants/{historyId}/check-out")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Check out an active tenant and archive to previous tenant history")]
    public async Task<IActionResult> OwnerCheckOut([FromRoute] Guid historyId, [FromBody] OwnerCheckOutDto? dto = null, CancellationToken ct = default)
    {
        var ok = await _service.OwnerCheckOutTenantAsync(User.GetUserId(), historyId, dto ?? new OwnerCheckOutDto(), ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Tenant occupancy record not found or access denied."));
        return Ok(ApiResponse<bool>.Success(true, "Tenant checked out and moved to Previous Tenant History."));
    }
}
