using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Properties;

public class Amenity : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Icon { get; set; } = "Check";
    public string? Category { get; set; }

    public ICollection<PropertyAmenity> PropertyAmenities { get; set; } = new List<PropertyAmenity>();
}

