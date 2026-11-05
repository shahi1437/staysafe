using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Complaints.DTOs;

public class ComplaintDto
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;

    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string RoomSeatInfo { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public ComplaintStatus Status { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public string? ResolutionNotes { get; set; }
}

