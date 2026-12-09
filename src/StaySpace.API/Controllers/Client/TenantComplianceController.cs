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

    private readonly ITenantComplianceService _service;
    private readonly IDocumentAccessService _documentAccess;
    private readonly IWebHostEnvironment _env;

    public TenantComplianceController(
        ITenantComplianceService service,
        IDocumentAccessService documentAccess,
        IWebHostEnvironment env)
    {
        _service = service;
        _documentAccess = documentAccess;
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
    [SwaggerOperation(Summary = "Upload private tenant NID / ID document image (max 3 MB, JPG/PNG/WebP, stored outside wwwroot)")]
    public async Task<IActionResult> UploadDocument(IFormFile file, CancellationToken ct)
    {
        var saved = await UploadSecurityHelper.SavePrivateDocumentAsync(
            file,
            _env.ContentRootPath,
            "documents",
            User.GetUserId(),
            MaxDocumentBytes,
            ct);

        return Ok(ApiResponse<object>.Success(new
        {
            url = saved.Url,
            fileName = saved.FileName,
            sizeBytes = saved.SizeBytes
        }, "Private document image uploaded securely."));
    }

    [HttpGet("documents/{docId:guid}/file")]
    [Authorize(Roles = "Tenant,Seeker,Owner,Police,SuperAdmin")]
    [SwaggerOperation(Summary = "Download/view an authorized private tenant identity document")]
    public async Task<IActionResult> GetDocumentFile([FromRoute] Guid docId, CancellationToken ct)
    {
        var decision = await _documentAccess.AuthorizeTenantDocumentAsync(docId, User.GetUserId(), User.GetUserRole(), ct);
        if (!decision.IsAllowed || string.IsNullOrWhiteSpace(decision.FileUrl))
            return Forbid();

        return ServePrivateDocument(decision.FileUrl, "documents");
    }

    [HttpGet("files/{fileName}")]
    [Authorize(Roles = "Tenant,Seeker,Owner,Police,SuperAdmin")]
    [SwaggerOperation(Summary = "Download/view an authorized private tenant identity document by filename")]
    public async Task<IActionResult> GetDocumentFileByName([FromRoute] string fileName, CancellationToken ct)
    {
        var decision = await _documentAccess.AuthorizeTenantDocumentByFileNameAsync(fileName, User.GetUserId(), User.GetUserRole(), ct);
        if (!decision.IsAllowed || string.IsNullOrWhiteSpace(decision.FileUrl))
            return Forbid();

        return ServePrivateDocument(decision.FileUrl, "documents");
    }

    private IActionResult ServePrivateDocument(string fileUrl, string subFolder)
    {
        var physicalPath = UploadSecurityHelper.ResolvePrivateDocumentPath(
            _env.ContentRootPath,
            _env.WebRootPath,
            subFolder,
            fileUrl);

        if (string.IsNullOrWhiteSpace(physicalPath))
            return NotFound(ApiResponse<object>.Failure("Private document file not found."));

        Response.Headers.CacheControl = "private, no-store";
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return PhysicalFile(physicalPath, UploadSecurityHelper.GetImageContentType(physicalPath));
    }

    [HttpPost("documents")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Attach uploaded NID Front/Back or Work/Institution ID document metadata")]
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
