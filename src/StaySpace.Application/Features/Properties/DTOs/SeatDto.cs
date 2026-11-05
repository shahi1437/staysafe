using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.DTOs;

public class SeatDto
{
    public Guid Id { get; set; }
    public string SeatLabel { get; set; } = string.Empty;
    public decimal SeatRent { get; set; }
    public SeatStatus Status { get; set; }
    public string? TenantName { get; set; }
    public string? TenantPhone { get; set; }
}

