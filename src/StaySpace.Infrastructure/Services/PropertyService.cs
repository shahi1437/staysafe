using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Application.Features.Properties.Services;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PropertyService : IPropertyService
{
    private readonly StaySpaceDbContext _context;

    public PropertyService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<PropertyDetailsDto?> GetPropertyByIdAsync(Guid id, CancellationToken ct = default)
    {
        var property = await _context.Properties
            .AsNoTracking()
            .Include(p => p.Owner)
            .Include(p => p.PropertyAmenities).ThenInclude(pa => pa.Amenity)
            .Include(p => p.Images)
            .Include(p => p.Rooms).ThenInclude(r => r.Seats).ThenInclude(s => s.CurrentTenant)
            .FirstOrDefaultAsync(p => p.Id == id && !p.IsDeleted, ct);

        if (property == null) return null;

        return new PropertyDetailsDto
        {
            Id = property.Id,
            OwnerId = property.OwnerId,
            OwnerName = property.Owner.FullName,
            OwnerPhone = property.Owner.Phone,
            Title = property.Title,
            Description = property.Description,
            PropertyType = property.PropertyType,
            GenderTarget = property.GenderTarget,
            RentalTarget = property.RentalTarget,
            Address = property.Address,
            Area = property.Area,
            City = property.City,
            Latitude = property.Latitude,
            Longitude = property.Longitude,
            BaseRent = property.BaseRent,
            CoverImageUrl = property.CoverImageUrl,
            IsVerified = property.IsVerified,
            IsApproved = property.IsApproved,
            AvailableSeatCount = property.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            Amenities = property.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList(),
            Images = property.Images.OrderBy(i => i.DisplayOrder).Select(i => i.ImageUrl).ToList(),
            Rooms = property.Rooms.Select(r => new RoomDto
            {
                Id = r.Id,
                RoomNumber = r.RoomNumber,
                FloorNumber = r.FloorNumber,
                RentalTarget = r.RentalTarget,
                BaseRent = r.BaseRent,
                MaxCapacity = r.MaxCapacity,
                AttachedBath = r.AttachedBath,
                Balcony = r.Balcony,
                Seats = r.Seats.Select(s => new SeatDto
                {
                    Id = s.Id,
                    SeatLabel = s.SeatLabel,
                    SeatRent = s.SeatRent,
                    Status = s.Status,
                    TenantName = s.CurrentTenant?.FullName,
                    TenantPhone = s.CurrentTenant?.Phone
                }).ToList()
            }).ToList()
        };
    }

    public async Task<List<PropertyDetailsDto>> GetOwnerPropertiesAsync(Guid ownerId, CancellationToken ct = default)
    {
        var properties = await _context.Properties
            .AsNoTracking()
            .Where(p => p.OwnerId == ownerId && !p.IsDeleted)
            .Include(p => p.Owner)
            .Include(p => p.PropertyAmenities).ThenInclude(pa => pa.Amenity)
            .Include(p => p.Rooms).ThenInclude(r => r.Seats)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(ct);

        return properties.Select(p => new PropertyDetailsDto
        {
            Id = p.Id,
            OwnerId = p.OwnerId,
            OwnerName = p.Owner.FullName,
            OwnerPhone = p.Owner.Phone,
            Title = p.Title,
            Description = p.Description,
            PropertyType = p.PropertyType,
            GenderTarget = p.GenderTarget,
            RentalTarget = p.RentalTarget,
            Address = p.Address,
            Area = p.Area,
            City = p.City,
            BaseRent = p.BaseRent,
            CoverImageUrl = p.CoverImageUrl,
            IsVerified = p.IsVerified,
            IsApproved = p.IsApproved,
            AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList(),
            Rooms = p.Rooms.Select(r => new RoomDto
            {
                Id = r.Id,
                RoomNumber = r.RoomNumber,
                FloorNumber = r.FloorNumber,
                RentalTarget = r.RentalTarget,
                BaseRent = r.BaseRent,
                MaxCapacity = r.MaxCapacity,
                AttachedBath = r.AttachedBath,
                Balcony = r.Balcony,
                Seats = r.Seats.Select(s => new SeatDto
                {
                    Id = s.Id,
                    SeatLabel = s.SeatLabel,
                    SeatRent = s.SeatRent,
                    Status = s.Status
                }).ToList()
            }).ToList()
        }).ToList();
    }

    public async Task<Guid> CreatePropertyAsync(Guid ownerId, CreatePropertyDto dto, CancellationToken ct = default)
    {
        var property = new Property
        {
            OwnerId = ownerId,
            Title = dto.Title,
            Description = dto.Description,
            PropertyType = dto.PropertyType,
            GenderTarget = dto.GenderTarget,
            RentalTarget = dto.RentalTarget,
            Address = dto.Address,
            Area = dto.Area,
            City = dto.City,
            BaseRent = dto.BaseRent,
            CoverImageUrl = dto.CoverImageUrl ?? "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&q=70",
            IsApproved = true, // Default active for demonstration
            IsActive = true,
            IsVerified = true
        };

        // Automatically scaffold building, rooms and seats
        var building = new Building
        {
            BuildingName = "Main Block",
            TotalFloors = dto.TotalFloors,
            Property = property
        };
        property.Buildings.Add(building);

        var roomsPerFloor = Math.Max(1, dto.TotalRooms / Math.Max(1, dto.TotalFloors));
        for (int f = 1; f <= dto.TotalFloors; f++)
        {
            for (int r = 1; r <= roomsPerFloor; r++)
            {
                var roomNumber = $"{f}0{r}";
                var room = new Room
                {
                    Property = property,
                    Building = building,
                    RoomNumber = roomNumber,
                    FloorNumber = f,
                    RentalTarget = dto.RentalTarget,
                    BaseRent = dto.BaseRent,
                    MaxCapacity = dto.RentalTarget == RentalTarget.PerSeat ? 3 : 1,
                    AttachedBath = r % 2 == 0,
                    Balcony = r == 1
                };

                if (dto.RentalTarget == RentalTarget.PerSeat)
                {
                    room.Seats.Add(new Seat { SeatLabel = "Bed A (Window)", SeatRent = dto.BaseRent, Status = SeatStatus.Available, Room = room });
                    room.Seats.Add(new Seat { SeatLabel = "Bed B (Middle)", SeatRent = dto.BaseRent, Status = SeatStatus.Available, Room = room });
                    room.Seats.Add(new Seat { SeatLabel = "Bed C (Door)", SeatRent = dto.BaseRent, Status = SeatStatus.Available, Room = room });
                }
                else
                {
                    room.Seats.Add(new Seat { SeatLabel = "Entire Unit", SeatRent = dto.BaseRent, Status = SeatStatus.Available, Room = room });
                }

                property.Rooms.Add(room);
            }
        }

        // Attach amenities
        if (dto.Amenities.Count > 0)
        {
            var existingAmenities = await _context.Amenities
                .Where(a => dto.Amenities.Contains(a.Name))
                .ToListAsync(ct);

            foreach (var am in existingAmenities)
            {
                property.PropertyAmenities.Add(new PropertyAmenity { Property = property, Amenity = am });
            }
        }

        _context.Properties.Add(property);
        await _context.SaveChangesAsync(ct);
        return property.Id;
    }

    public async Task<bool> TogglePropertyStatusAsync(Guid propertyId, Guid ownerId, CancellationToken ct = default)
    {
        var property = await _context.Properties.FirstOrDefaultAsync(p => p.Id == propertyId && p.OwnerId == ownerId, ct);
        if (property == null) return false;

        property.IsActive = !property.IsActive;
        property.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }
}

