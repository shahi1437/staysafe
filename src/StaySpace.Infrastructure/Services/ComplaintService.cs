using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Complaints.DTOs;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Entities.Discovery;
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
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == tenantId && !u.IsDeleted, ct);
        if (user == null)
            throw new NotFoundException("User account not found.");

        if (user.Role != UserRole.Tenant && user.Role != UserRole.SuperAdmin)
            throw new ValidationException("Only checked-in tenants can lodge maintenance complaints.");

        if (user.Role == UserRole.Tenant)
        {
            var hasResidency = await Tenancies.ActiveBookings(_context).AnyAsync(b =>
                b.SeekerId == tenantId &&
                b.PropertyId == dto.PropertyId, ct)
                || await Tenancies.ActiveHistories(_context).AnyAsync(h =>
                    h.TenantUserId == tenantId &&
                    h.PropertyId == dto.PropertyId, ct);

            if (!hasResidency)
                throw new ValidationException("You can only file maintenance tickets for a property you actively reside in.");
        }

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

        var home = await _context.Properties.AsNoTracking()
            .Where(p => p.Id == dto.PropertyId)
            .Select(p => new { p.OwnerId, p.Title })
            .FirstOrDefaultAsync(ct);
        if (home != null)
            Notify(home.OwnerId, "New Complaint", $"{user.FullName} reported \"{complaint.Title}\" at {home.Title}.", "/portal/owner/complaints");

        await _context.SaveChangesAsync(ct);
        return complaint.Id;
    }

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification
        {
            UserId = userId,
            Title = title,
            Message = message.Length > 500 ? message[..500] : message,
            Category = "System",
            TargetUrl = url,
            IsRead = false
        });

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

        if (complaint.Status != newStatus)
            Notify(complaint.TenantId, "Complaint Updated",
                $"\"{complaint.Title}\" is now {(newStatus == ComplaintStatus.InProgress ? "in progress" : newStatus.ToString().ToLowerInvariant())}.",
                "/portal/tenant/complaints");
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

