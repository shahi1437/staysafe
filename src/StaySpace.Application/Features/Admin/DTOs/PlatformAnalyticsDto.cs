namespace StaySpace.Application.Features.Admin.DTOs;

public class PlatformAnalyticsDto
{
    public int TotalOwners { get; set; }
    public int TotalProperties { get; set; }
    public int TotalActiveTenants { get; set; }
    public decimal TotalRevenueThisMonth { get; set; }
    public double OccupancyRate { get; set; }
    public int PendingKycCount { get; set; }
    public int PendingModerationCount { get; set; }
}

