namespace StaySpace.Application.Features.Admin.DTOs;

public class SubscriptionPlanDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int MaxProperties { get; set; }
    public int MaxRooms { get; set; }
    public decimal MonthlyPrice { get; set; }
    public decimal PlatformCommissionPct { get; set; }
    public bool IsActive { get; set; }
}

