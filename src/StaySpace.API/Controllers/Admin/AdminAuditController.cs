using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StaySpace.Infrastructure.Persistence;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

public class AuditLogRecord
{
    public string Id { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string PerformedBy { get; set; } = string.Empty;
    public string TargetId { get; set; } = string.Empty;
    public string TargetType { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; }
    public string Details { get; set; } = string.Empty;
}

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/audit-logs")]
[Produces("application/json")]
public class AdminAuditController : ControllerBase
{
    private readonly StaySpaceDbContext _context;

    public AdminAuditController(StaySpaceDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "Retrieve immutable chronological platform audit trail")]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? search = null,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _context.AuditLogs
            .AsNoTracking()
            .Where(a => !a.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(l =>
                l.Action.ToLower().Contains(s) ||
                l.ActorEmail.ToLower().Contains(s) ||
                l.Details.ToLower().Contains(s) ||
                l.TargetType.ToLower().Contains(s));
        }

        if (from.HasValue) query = query.Where(l => l.Timestamp >= DateTime.SpecifyKind(from.Value, DateTimeKind.Utc));
        if (to.HasValue) query = query.Where(l => l.Timestamp <= DateTime.SpecifyKind(to.Value, DateTimeKind.Utc));

        var total = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(l => l.Timestamp)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new AuditLogRecord
            {
                Id = l.Id.ToString(),
                Action = l.Action,
                PerformedBy = l.ActorEmail,
                TargetId = l.TargetId,
                TargetType = l.TargetType,
                Timestamp = l.Timestamp,
                Details = l.Details
            })
            .ToListAsync(ct);

        return Ok(new
        {
            items,
            totalCount = total,
            pageNumber = page,
            pageSize,
            totalPages = (int)Math.Ceiling(total / (double)pageSize)
        });
    }
}
