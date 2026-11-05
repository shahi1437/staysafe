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
    [SwaggerOperation(Summary = "Retrieve chronological platform administrative and compliance audit trail")]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? search = null,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        CancellationToken ct = default)
    {
        var logs = new List<AuditLogRecord>();

        // 1. Kyc submissions & verifications
        var kycs = await _context.OwnerKycDocuments
            .Include(k => k.User)
            .OrderByDescending(k => k.CreatedAt)
            .Take(20)
            .ToListAsync(ct);

        foreach (var k in kycs)
        {
            logs.Add(new AuditLogRecord
            {
                Id = $"kyc-{k.Id.ToString()[..8]}",
                Action = k.VerificationStatus == "Verified" ? "KYC_VERIFIED" : (k.VerificationStatus == "Rejected" ? "KYC_REJECTED" : "KYC_SUBMITTED"),
                PerformedBy = k.VerificationStatus == "Pending" ? k.User.Email : "admin@stayspace.com",
                TargetId = k.UserId.ToString(),
                TargetType = "Owner",
                Timestamp = k.VerifiedAt ?? k.CreatedAt,
                Details = $"KYC {k.VerificationStatus.ToLower()} for {k.User.FullName} (NID: {k.NidNumber})"
            });
        }

        // 2. Property moderations
        var props = await _context.Properties
            .Include(p => p.Owner)
            .OrderByDescending(p => p.CreatedAt)
            .Take(20)
            .ToListAsync(ct);

        foreach (var p in props)
        {
            logs.Add(new AuditLogRecord
            {
                Id = $"prop-{p.Id.ToString()[..8]}",
                Action = p.IsApproved ? "PROPERTY_APPROVED" : "PROPERTY_LISTED",
                PerformedBy = p.IsApproved ? "admin@stayspace.com" : p.Owner.Email,
                TargetId = p.Id.ToString(),
                TargetType = "Property",
                Timestamp = p.UpdatedAt ?? p.CreatedAt,
                Details = $"{p.Title} at {p.Area}, {p.City} (Status: {(p.IsApproved ? "Approved" : "Pending")})"
            });
        }

        // 3. System Plan updates
        var plans = await _context.SubscriptionPlans.ToListAsync(ct);
        foreach (var pl in plans)
        {
            logs.Add(new AuditLogRecord
            {
                Id = $"plan-{pl.Id.ToString()[..8]}",
                Action = "PLAN_UPDATED",
                PerformedBy = "admin@stayspace.com",
                TargetId = pl.Id.ToString(),
                TargetType = "SubscriptionPlan",
                Timestamp = pl.UpdatedAt ?? pl.CreatedAt,
                Details = $"{pl.Name} Tier: ৳{pl.MonthlyPrice}/mo, Max {pl.MaxProperties} props, {pl.PlatformCommissionPct}% fee"
            });
        }

        // Sort unified logs
        var query = logs.OrderByDescending(l => l.Timestamp).AsEnumerable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(l =>
                l.Action.ToLower().Contains(s) ||
                l.PerformedBy.ToLower().Contains(s) ||
                l.Details.ToLower().Contains(s));
        }

        if (from.HasValue) query = query.Where(l => l.Timestamp >= from.Value);
        if (to.HasValue) query = query.Where(l => l.Timestamp <= to.Value);

        var total = query.Count();
        var items = query.Skip((page - 1) * pageSize).Take(pageSize).ToList();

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

