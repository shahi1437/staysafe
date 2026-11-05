namespace StaySpace.Application.Features.Complaints.DTOs;

public class CreateComplaintDto
{
    public Guid PropertyId { get; set; }
    public string Category { get; set; } = "Other";
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

