using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Properties;

public class PropertyAmenity : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid AmenityId { get; set; }
    public Amenity Amenity { get; set; } = null!;
}

