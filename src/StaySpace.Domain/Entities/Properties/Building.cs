using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Properties;

public class Building : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public string BuildingName { get; set; } = "Main Block";
    public int TotalFloors { get; set; } = 1;

    public ICollection<Room> Rooms { get; set; } = new List<Room>();
}

