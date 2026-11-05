using StaySpace.Application.Features.Complaints.DTOs;
using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Complaints.Services;

public interface IComplaintService
{
    Task<Guid> SubmitComplaintAsync(Guid tenantId, CreateComplaintDto dto, CancellationToken ct = default);
    Task<List<ComplaintDto>> GetTenantComplaintsAsync(Guid tenantId, CancellationToken ct = default);
    Task<List<ComplaintDto>> GetOwnerComplaintsAsync(Guid ownerId, CancellationToken ct = default);
    Task<bool> UpdateComplaintStatusAsync(Guid complaintId, Guid ownerId, ComplaintStatus newStatus, string? notes = null, CancellationToken ct = default);
}

