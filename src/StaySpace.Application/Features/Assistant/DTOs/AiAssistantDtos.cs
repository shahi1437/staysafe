namespace StaySpace.Application.Features.Assistant.DTOs;

public class AiAssistRequestDto
{
    public string Question { get; set; } = string.Empty;
    public string Lang { get; set; } = "en";
    public string? Role { get; set; }
    public string? CurrentArea { get; set; }
}

public class AiSuggestedSearchDto
{
    public string? Query { get; set; }
    public string? City { get; set; }
    public string? PropertyType { get; set; }
    public string? GenderTarget { get; set; }
    public decimal? MaxRent { get; set; }
    public decimal? MinRent { get; set; }
    public List<string>? Amenities { get; set; }
}

public class AiAssistResponseDto
{
    public bool Enabled { get; set; }
    public string Mode { get; set; } = "local_nlu";
    public string? Intent { get; set; }
    public string? Answer { get; set; }
    public string? Route { get; set; }
    public AiSuggestedSearchDto? SuggestedSearch { get; set; }
}
