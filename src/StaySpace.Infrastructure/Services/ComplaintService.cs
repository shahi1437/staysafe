using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Complaints.DTOs;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class ComplaintService : IComplaintService
{
    private readonly StaySpaceDbContext _context;

    public ComplaintService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<Guid> SubmitComplaintAsync(Guid tenantId, CreateComplaintDto dto, CancellationToken ct = default)
    {
        var complaint = new Complaint
        {
            TenantId = tenantId,
            PropertyId = dto.PropertyId,
            Category = dto.Category,
            Title = dto.Title,
            Description = dto.Description,
            Status = ComplaintStatus.Pending
        };

        _context.Complaints.Add(complaint);
        await _context.SaveChangesAsync(ct);
        return complaint.Id;
    }

    public async Task<List<ComplaintDto>> GetTenantComplaintsAsync(Guid tenantId, CancellationToken ct = default)
    {
        return await _context.Complaints
            .AsNoTracking()
            .Where(c => c.TenantId == tenantId && !c.IsDeleted)
            .Include(c => c.Property)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new ComplaintDto
            {
                Id = c.Id,
                TenantId = c.TenantId,
                PropertyId = c.PropertyId,
                PropertyTitle = c.Property.Title,
                Category = c.Category,
                Title = c.Title,
                Description = c.Description,
                Status = c.Status,
                CreatedAt = c.CreatedAt,
                ResolvedAt = c.ResolvedAt,
                ResolutionNotes = c.ResolutionNotes
            })
            .ToListAsync(ct);
    }

    public async Task<List<ComplaintDto>> GetOwnerComplaintsAsync(Guid ownerId, CancellationToken ct = default)
    {
        return await _context.Complaints
            .AsNoTracking()
            .Where(c => c.Property.OwnerId == ownerId && !c.IsDeleted)
            .Include(c => c.Tenant)
            .Include(c => c.Property)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new ComplaintDto
            {
                Id = c.Id,
                TenantId = c.TenantId,
                TenantName = c.Tenant.FullName,
                TenantPhone = c.Tenant.Phone,
                PropertyId = c.PropertyId,
                PropertyTitle = c.Property.Title,
                Category = c.Category,
                Title = c.Title,
                Description = c.Description,
                Status = c.Status,
                CreatedAt = c.CreatedAt,
                ResolvedAt = c.ResolvedAt,
                ResolutionNotes = c.ResolutionNotes
            })
            .ToListAsync(ct);
    }

    public async Task<bool> UpdateComplaintStatusAsync(Guid complaintId, Guid ownerId, ComplaintStatus newStatus, string? notes = null, CancellationToken ct = default)
    {
        var complaint = await _context.Complaints
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.Id == complaintId && c.Property.OwnerId == ownerId, ct);

        if (complaint == null) return false;

        complaint.Status = newStatus;
        complaint.UpdatedAt = DateTime.UtcNow;

        if (newStatus == ComplaintStatus.Resolved)
        {
            complaint.ResolvedAt = DateTime.UtcNow;
            if (!string.IsNullOrWhiteSpace(notes)) complaint.ResolutionNotes = notes;
        }

        await _context.SaveChangesAsync(ct);
        return true;
    }
}

