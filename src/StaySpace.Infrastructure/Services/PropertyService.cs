using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Community;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Application.Features.Properties.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PropertyService : IPropertyService
{
    private readonly StaySpaceDbContext _context;

    private static readonly Dictionary<string, string> AmenitySynonyms = new(StringComparer.OrdinalIgnoreCase)
    {
        ["WiFi Internet"] = "WiFi",
        ["Generator Backup"] = "Generator",
        ["Air Conditioning"] = "AC",
        ["Three-Time Meal"] = "Meal",
        ["Attached Bathroom"] = "Attached Bath",
        ["CCTV Security"] = "CCTV",
        ["Elevator (Lift)"] = "Lift",
    };

    public PropertyService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<PropertyDetailsDto?> GetPropertyByIdAsync(Guid id, Guid? viewerId = null, bool isAdmin = false, CancellationToken ct = default)
    {
        var property = await _context.Properties
            .AsNoTracking()
            .Include(p => p.Owner)
            .Include(p => p.PropertyAmenities).ThenInclude(pa => pa.Amenity)
            .Include(p => p.Images)
            .Include(p => p.Rooms).ThenInclude(r => r.Seats).ThenInclude(s => s.CurrentTenant)
            .FirstOrDefaultAsync(p => p.Id == id && !p.IsDeleted, ct);

        if (property == null) return null;

        var isOwnerOrAdmin = isAdmin || (viewerId.HasValue && property.OwnerId == viewerId.Value);

        if (!(property.IsApproved && property.IsActive) && !isOwnerOrAdmin)
        {
            return null;
        }

        var visibleOwnerPhone = isOwnerOrAdmin || viewerId.HasValue ? property.Owner.Phone : string.Empty;
        var visibleOwnerEmail = isOwnerOrAdmin || viewerId.HasValue ? property.Owner.Email : string.Empty;
        var now = DateTime.UtcNow;
        var isBoosted = await _context.Advertisements.AnyAsync(a =>
            a.PropertyId == property.Id &&
            !a.IsDeleted &&
            a.Status == "Active" &&
            a.IsApprovedByAdmin &&
            a.IsBoosted &&
            (!a.BoostExpiresAt.HasValue || a.BoostExpiresAt >= now), ct);

        var ratingAgg = await _context.PropertyReviews
            .AsNoTracking()
            .Where(r => r.PropertyId == property.Id && !r.IsDeleted)
            .GroupBy(r => r.PropertyId)
            .Select(g => new { Avg = g.Average(r => (double)r.Rating), Count = g.Count() })
            .FirstOrDefaultAsync(ct);

        return new PropertyDetailsDto
        {
            Id = property.Id,
            OwnerId = property.OwnerId,
            OwnerName = property.Owner.FullName,
            OwnerPhone = visibleOwnerPhone,
            OwnerEmail = visibleOwnerEmail,
            Title = property.Title,
            Description = property.Description,
            PropertyType = property.PropertyType,
            GenderTarget = property.GenderTarget,
            RentalTarget = property.RentalTarget,
            Address = property.Address,
            Area = property.Area,
            City = property.City,
            HouseHoldingNumber = property.HouseHoldingNumber,
            Latitude = property.Latitude,
            Longitude = property.Longitude,
            IsApproximateLocation = IsApproximate(property.Latitude, property.Longitude),
            FlatSizeSqFt = property.FlatSizeSqFt,
            RoomCount = property.RoomCount > 0 ? property.RoomCount : property.Rooms.Count,
            BaseRent = property.BaseRent,
            GasBill = property.GasBill,
            WaterBill = property.WaterBill,
            TermsAndConditions = property.TermsAndConditions,
            CoverImageUrl = property.CoverImageUrl,
            IsVerified = property.IsVerified,
            IsPoliceVerified = property.IsPoliceVerified && (!property.PoliceVerificationExpiresAt.HasValue || property.PoliceVerificationExpiresAt >= now),
            PoliceVerifiedAt = property.PoliceVerifiedAt,
            PoliceVerificationExpiresAt = property.PoliceVerificationExpiresAt,
            IsApproved = property.IsApproved,
            IsActive = property.IsActive,
            VideoUrl = property.VideoUrl,
            LastConfirmedAt = property.LastConfirmedAt is { } at ? Text.AsUtc(at) : null,
            IsBoosted = isBoosted,
            AverageRating = ratingAgg != null ? Math.Round(ratingAgg.Avg, 1) : 0,
            ReviewCount = ratingAgg?.Count ?? 0,
            AvailableSeatCount = property.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            Amenities = property.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList(),
            Images = property.Images.OrderBy(i => i.DisplayOrder).Select(i => i.ImageUrl).ToList(),
            Rooms = property.Rooms
                .OrderBy(r => r.FloorNumber)
                .ThenBy(r => r.RoomNumber)
                .Select(r => new RoomDto
                {
                    Id = r.Id,
                    RoomNumber = r.RoomNumber,
                    FloorNumber = r.FloorNumber,
                    RentalTarget = r.RentalTarget,
                    BaseRent = r.BaseRent,
                    MaxCapacity = r.MaxCapacity,
                    AttachedBath = r.AttachedBath,
                    Balcony = r.Balcony,
                    Seats = r.Seats.OrderBy(s => s.SeatLabel).Select(s => new SeatDto
                    {
                        Id = s.Id,
                        SeatLabel = s.SeatLabel,
                        SeatRent = s.SeatRent,
                        Status = s.Status,
                        TenantName = isOwnerOrAdmin ? s.CurrentTenant?.FullName : null,
                        TenantPhone = isOwnerOrAdmin ? s.CurrentTenant?.Phone : null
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
            .Include(p => p.Images)
            .Include(p => p.Rooms).ThenInclude(r => r.Seats).ThenInclude(s => s.CurrentTenant)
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
            HouseHoldingNumber = p.HouseHoldingNumber,
            FlatSizeSqFt = p.FlatSizeSqFt,
            RoomCount = p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count,
            BaseRent = p.BaseRent,
            GasBill = p.GasBill,
            WaterBill = p.WaterBill,
            TermsAndConditions = p.TermsAndConditions,
            CoverImageUrl = p.CoverImageUrl,
            IsVerified = p.IsVerified,
            IsApproved = p.IsApproved,
            IsActive = p.IsActive,
            VideoUrl = p.VideoUrl,
            LastConfirmedAt = p.LastConfirmedAt is { } at ? Text.AsUtc(at) : null,
            Latitude = p.Latitude,
            Longitude = p.Longitude,
            IsApproximateLocation = IsApproximate(p.Latitude, p.Longitude),
            AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList(),
            Images = p.Images.OrderBy(i => i.DisplayOrder).Select(i => i.ImageUrl).ToList(),
            Rooms = p.Rooms.OrderBy(r => r.FloorNumber).ThenBy(r => r.RoomNumber).Select(r => new RoomDto
            {
                Id = r.Id,
                RoomNumber = r.RoomNumber,
                FloorNumber = r.FloorNumber,
                RentalTarget = r.RentalTarget,
                BaseRent = r.BaseRent,
                MaxCapacity = r.MaxCapacity,
                AttachedBath = r.AttachedBath,
                Balcony = r.Balcony,
                Seats = r.Seats.OrderBy(s => s.SeatLabel).Select(s => new SeatDto
                {
                    Id = s.Id,
                    SeatLabel = s.SeatLabel,
                    SeatRent = s.SeatRent,
                    Status = s.Status,
                    TenantName = s.CurrentTenant?.FullName,
                    TenantPhone = s.CurrentTenant?.Phone
                }).ToList()
            }).ToList()
        }).ToList();
    }

    public async Task<Guid> CreatePropertyAsync(Guid ownerId, CreatePropertyDto dto, CancellationToken ct = default)
    {
        var totalFloors = Math.Max(1, dto.TotalFloors);
        var totalRooms = Math.Max(1, dto.TotalRooms);
        var coverUrl = dto.ImageUrls.FirstOrDefault()
                       ?? dto.CoverImageUrl
                       ?? "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&q=70";

        var (lat, lng) = PinFrom(dto) ?? ResolveCoordinates(dto.City, dto.Area);

        var property = new Property
        {
            OwnerId = ownerId,
            Title = dto.Title.Trim(),
            Description = dto.Description.Trim(),
            VideoUrl = string.IsNullOrWhiteSpace(dto.VideoUrl) ? null : VideoLink.Require(dto.VideoUrl.Trim()),
            PropertyType = dto.PropertyType,
            GenderTarget = dto.GenderTarget,
            RentalTarget = dto.RentalTarget,
            Address = dto.Address.Trim(),
            Area = dto.Area.Trim(),
            City = dto.City.Trim(),
            HouseHoldingNumber = dto.HouseHoldingNumber?.Trim(),
            Latitude = lat,
            Longitude = lng,
            FlatSizeSqFt = dto.FlatSizeSqFt,
            RoomCount = totalRooms,
            BaseRent = dto.BaseRent,
            GasBill = dto.GasBill,
            WaterBill = dto.WaterBill,
            TermsAndConditions = dto.TermsAndConditions?.Trim(),
            CoverImageUrl = coverUrl,
            IsApproved = false,
            IsActive = true,
            IsVerified = false
        };

        for (int i = 0; i < dto.ImageUrls.Count; i++)
        {
            if (string.IsNullOrWhiteSpace(dto.ImageUrls[i])) continue;
            property.Images.Add(new PropertyImage
            {
                Property = property,
                ImageUrl = dto.ImageUrls[i].Trim(),
                IsFeatured = i == 0,
                DisplayOrder = i
            });
        }

        var building = new Building
        {
            BuildingName = "Main Block",
            TotalFloors = totalFloors,
            Property = property
        };
        property.Buildings.Add(building);

        int basePerFloor = totalRooms / totalFloors;
        int remainder = totalRooms % totalFloors;

        for (int f = 1; f <= totalFloors; f++)
        {
            int roomsOnFloor = basePerFloor + (f <= remainder ? 1 : 0);
            for (int r = 1; r <= roomsOnFloor; r++)
            {
                var roomNumber = $"{f}{r:D2}";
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

        await SyncAmenitiesAsync(property, dto.Amenities, ct);

        _context.Properties.Add(property);

        var owner = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == ownerId, ct);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = owner?.Email ?? ownerId.ToString(),
            Action = "PROPERTY_SUBMITTED",
            TargetType = "Property",
            TargetId = property.Id.ToString(),
            Details = $"Owner submitted '{property.Title}' in {property.Area}, {property.City} for Admin moderation."
        });

        await _context.SaveChangesAsync(ct);
        return property.Id;
    }

    public async Task<bool> UpdatePropertyAsync(Guid propertyId, Guid actorId, CreatePropertyDto dto, bool isAdmin = false, CancellationToken ct = default)
    {
        var property = await _context.Properties
            .Include(p => p.PropertyAmenities)
                .ThenInclude(pa => pa.Amenity)
            .Include(p => p.Images)
            .FirstOrDefaultAsync(p => p.Id == propertyId && !p.IsDeleted, ct);

        if (property == null) return false;
        if (!isAdmin && property.OwnerId != actorId) return false;

        if (!string.Equals(property.City.Trim(), dto.City.Trim(), StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(property.Area.Trim(), dto.Area.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            (property.Latitude, property.Longitude) = ResolveCoordinates(dto.City, dto.Area);
        }
        if (PinFrom(dto) is { } pin)
            (property.Latitude, property.Longitude) = pin;

        // An approval covers what the administrator saw. Changing the place, the text or the photos needs a new look,
        // otherwise an approved listing could be turned into a different one.
        var newPhotos = dto.ImageUrls.Where(u => !string.IsNullOrWhiteSpace(u)).Select(u => u.Trim()).ToList();
        var videoUrl = string.IsNullOrWhiteSpace(dto.VideoUrl) ? null : VideoLink.Require(dto.VideoUrl.Trim());
        var contentChanged = property.VideoUrl != videoUrl || property.Title != dto.Title.Trim() || property.Description != dto.Description.Trim()
            || property.Address != dto.Address.Trim() || property.Area != dto.Area.Trim() || property.City != dto.City.Trim()
            || (property.TermsAndConditions ?? string.Empty) != (dto.TermsAndConditions?.Trim() ?? string.Empty)
            || newPhotos.Any(u => u != property.CoverImageUrl && property.Images.All(i => i.ImageUrl != u));
        if (!isAdmin && property.IsApproved && contentChanged)
            (property.IsApproved, property.IsVerified) = (false, false);

        if (property.BaseRent != dto.BaseRent)
        {
            _context.RentChanges.Add(new RentChange { PropertyId = property.Id, OldRent = property.BaseRent, NewRent = dto.BaseRent });
            await UpdateUnitRentsAsync(property.Id, property.BaseRent, dto.BaseRent, ct);
        }

        property.Title = dto.Title.Trim();
        property.Description = dto.Description.Trim();
        property.VideoUrl = videoUrl;
        property.PropertyType = dto.PropertyType;
        property.GenderTarget = dto.GenderTarget;
        property.RentalTarget = dto.RentalTarget;
        property.Address = dto.Address.Trim();
        property.Area = dto.Area.Trim();
        property.City = dto.City.Trim();
        property.HouseHoldingNumber = dto.HouseHoldingNumber?.Trim();
        property.FlatSizeSqFt = dto.FlatSizeSqFt;
        if (dto.TotalRooms > 0) property.RoomCount = dto.TotalRooms;
        property.BaseRent = dto.BaseRent;
        property.GasBill = dto.GasBill;
        property.WaterBill = dto.WaterBill;
        property.TermsAndConditions = dto.TermsAndConditions?.Trim();
        property.UpdatedAt = DateTime.UtcNow;

        if (dto.ImageUrls.Count > 0)
        {
            _context.PropertyImages.RemoveRange(property.Images);
            property.CoverImageUrl = dto.ImageUrls[0].Trim();
            for (int i = 0; i < dto.ImageUrls.Count; i++)
            {
                if (string.IsNullOrWhiteSpace(dto.ImageUrls[i])) continue;
                _context.PropertyImages.Add(new PropertyImage
                {
                    PropertyId = property.Id,
                    ImageUrl = dto.ImageUrls[i].Trim(),
                    IsFeatured = i == 0,
                    DisplayOrder = i
                });
            }
        }
        else if (!string.IsNullOrWhiteSpace(dto.CoverImageUrl))
        {
            property.CoverImageUrl = dto.CoverImageUrl.Trim();
        }

        await SyncAmenitiesAsync(property, dto.Amenities, ct);

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            Action = "PROPERTY_UPDATED",
            TargetType = "Property",
            TargetId = property.Id.ToString(),
            Details = $"Updated details for '{property.Title}'."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> TogglePropertyStatusAsync(Guid propertyId, Guid ownerId, CancellationToken ct = default)
    {
        var property = await _context.Properties.FirstOrDefaultAsync(p => p.Id == propertyId && p.OwnerId == ownerId && !p.IsDeleted, ct);
        if (property == null) return false;

        property.IsActive = !property.IsActive;
        // Switching a listing on says that it is free.
        if (property.IsActive) property.LastConfirmedAt = DateTime.UtcNow;
        property.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> UpdateSeatStatusAsync(Guid seatId, Guid actorId, SeatStatus newStatus, bool isAdmin = false, CancellationToken ct = default)
    {
        var seat = await _context.Seats
            .Include(s => s.Room).ThenInclude(r => r.Property)
            .FirstOrDefaultAsync(s => s.Id == seatId && !s.IsDeleted, ct);

        if (seat == null) return false;
        if (!isAdmin && seat.Room.Property.OwnerId != actorId) return false;

        if (seat.Status == SeatStatus.Occupied && newStatus == SeatStatus.Available && seat.CurrentTenantId.HasValue)
        {
            await Tenancies.EndAsync(_context, seat.CurrentTenantId.Value, seat.Room.PropertyId, seat.Id, DateTime.UtcNow, ct);
            seat.CurrentTenantId = null;
        }
        else if (newStatus == SeatStatus.Maintenance && seat.Status == SeatStatus.Occupied && seat.CurrentTenantId.HasValue)
        {
            throw new ValidationException("Cannot mark an actively occupied seat as Maintenance while a tenant is checked in.");
        }

        seat.Status = newStatus;
        seat.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>
    /// New bookings take their price from the seat, so a new listing rent has to reach the seats too.
    /// Seats with their own price keep it, and so do people who live in a seat without any agreed rent on record.
    /// </summary>
    private async Task UpdateUnitRentsAsync(Guid propertyId, decimal oldRent, decimal newRent, CancellationToken ct)
    {
        var rooms = await _context.Rooms.Where(r => r.PropertyId == propertyId && r.BaseRent == oldRent).ToListAsync(ct);
        foreach (var room in rooms)
        {
            room.BaseRent = newRent;
            room.UpdatedAt = DateTime.UtcNow;
        }

        var seats = await _context.Seats.Where(s => s.Room.PropertyId == propertyId && s.SeatRent == oldRent).ToListAsync(ct);
        if (seats.Count == 0) return;

        var withAgreement = (await Tenancies.ActiveHistories(_context)
                .Where(h => h.PropertyId == propertyId && h.MonthlyRent > 0 && h.TenantUserId != null)
                .Select(h => h.TenantUserId).ToListAsync(ct))
            .Concat(await Tenancies.ActiveBookings(_context)
                .Where(b => b.PropertyId == propertyId && b.MonthlyRent > 0)
                .Select(b => (Guid?)b.SeekerId).ToListAsync(ct))
            .ToHashSet();

        foreach (var seat in seats.Where(s => s.Status != SeatStatus.Occupied || s.CurrentTenantId == null || withAgreement.Contains(s.CurrentTenantId)))
        {
            seat.SeatRent = newRent;
            seat.UpdatedAt = DateTime.UtcNow;
        }
    }

    /// <summary>Adds what is new and removes what was unticked; links that stay are not touched.</summary>
    private async Task SyncAmenitiesAsync(Property property, List<string> amenityNames, CancellationToken ct)
    {
        var normalizedNames = amenityNames
            .Where(a => !string.IsNullOrWhiteSpace(a))
            .Select(a => AmenitySynonyms.TryGetValue(a.Trim(), out var canonical) ? canonical : a.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var dropped = property.PropertyAmenities
            .Where(pa => !normalizedNames.Contains(pa.Amenity.Name, StringComparer.OrdinalIgnoreCase))
            .ToList();
        _context.PropertyAmenities.RemoveRange(dropped);

        normalizedNames.RemoveAll(n => property.PropertyAmenities.Any(pa => pa.Amenity.Name.Equals(n, StringComparison.OrdinalIgnoreCase)));
        if (normalizedNames.Count == 0) return;

        var allDbAmenities = await _context.Amenities.ToListAsync(ct);

        foreach (var name in normalizedNames)
        {
            var match = allDbAmenities.FirstOrDefault(a => a.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            if (match == null)
            {
                match = new Amenity { Name = name, Icon = "CheckCircle2", Category = "Facility" };
                _context.Amenities.Add(match);
                allDbAmenities.Add(match);
            }
            // Added through the context: the id is already set, so EF would take a link that is only
            // put in the collection of a saved listing for an existing row and fail to update it.
            _context.PropertyAmenities.Add(new PropertyAmenity { Property = property, Amenity = match });
        }
    }

    /// <summary>Where a listing lands when only the area was not recognised. Older listings from other districts were put here by mistake.</summary>
    public static readonly (double Lat, double Lng) DhakaCenter = (23.7808, 90.4071);

    // All districts except Dhaka, longest names first, so that "chapainawabganj" is not taken for a shorter name.
    private static readonly (string Name, double Lat, double Lng)[] Districts =
    {
        ("chapainababganj", 24.5965, 88.2775), ("chapainawabganj", 24.5965, 88.2775), ("brahmanbaria", 23.9571, 91.1119),
        ("khagrachhari", 23.1193, 91.9847), ("khagrachari", 23.1193, 91.9847), ("moulvibazar", 24.4829, 91.7774),
        ("maulvibazar", 24.4829, 91.7774), ("narayanganj", 23.6337, 90.4965), ("narayangonj", 23.6337, 90.4965),
        ("kishoreganj", 24.4449, 90.7766), ("lalmonirhat", 25.9165, 89.4532), ("lakshmipur", 22.9425, 90.8412),
        ("chattogram", 22.3569, 91.8211), ("chittagong", 22.3569, 91.8211), ("jhalakathi", 22.6423, 90.2004),
        ("jhalokathi", 22.6423, 90.2004), ("patuakhali", 22.3596, 90.3299), ("shariatpur", 23.2060, 90.3478),
        ("munshiganj", 23.5436, 90.5354), ("panchagarh", 26.3411, 88.5542), ("nilphamari", 25.9318, 88.8560),
        ("thakurgaon", 26.0337, 88.4617), ("mymensingh", 24.7471, 90.4203), ("rangamati", 22.6556, 92.1754),
        ("coxsbazar", 21.4432, 91.9738), ("coxsbazar", 21.4432, 91.9738), ("bandarban", 22.1953, 92.2184),
        ("sirajganj", 24.4534, 89.7007), ("joypurhat", 25.0964, 89.0400), ("nawabganj", 24.5965, 88.2775),
        ("chuadanga", 23.6402, 88.8418), ("jhenaidah", 23.5448, 89.1539), ("jhalokati", 22.6423, 90.2004),
        ("sunamganj", 25.0658, 91.3950), ("narsingdi", 23.9322, 90.7154), ("manikganj", 23.8602, 90.0018),
        ("madaripur", 23.1641, 90.1897), ("gopalganj", 23.0051, 89.8266), ("panchagar", 26.3411, 88.5542),
        ("gaibandha", 25.3288, 89.5281), ("netrakona", 24.8710, 90.7279), ("netrokona", 24.8710, 90.7279),
        ("noakhali", 22.8696, 91.0994), ("chandpur", 23.2333, 90.6713), ("laxmipur", 22.9425, 90.8412),
        ("rajshahi", 24.3694, 88.6241), ("satkhira", 22.7181, 89.0687), ("meherpur", 23.7622, 88.6318),
        ("bagerhat", 22.6516, 89.7859), ("jhenidah", 23.5448, 89.1539), ("pirojpur", 22.5781, 89.9984),
        ("barishal", 22.7010, 90.3535), ("habiganj", 24.3749, 91.4155), ("faridpur", 23.6071, 89.8429),
        ("dinajpur", 25.6217, 88.6355), ("kurigram", 25.8054, 89.6362), ("jamalpur", 24.9375, 89.9378),
        ("cumilla", 23.4607, 91.1809), ("comilla", 23.4607, 91.1809), ("naogaon", 24.8326, 88.9249),
        ("jashore", 23.1664, 89.2081), ("jessore", 23.1664, 89.2081), ("kushtia", 23.9013, 89.1205),
        ("barisal", 22.7010, 90.3535), ("barguna", 22.1592, 90.1256), ("gazipur", 24.0023, 90.4264),
        ("tangail", 24.2641, 89.9180), ("rajbari", 23.7574, 89.6445), ("rangpur", 25.7439, 89.2752),
        ("sherpur", 25.0205, 90.0153), ("bbaria", 23.9571, 91.1119), ("bogura", 24.8465, 89.3778),
        ("natore", 24.4206, 89.0003), ("narail", 23.1725, 89.5127), ("magura", 23.4873, 89.4200),
        ("khulna", 22.8456, 89.5403), ("sylhet", 24.9182, 91.8309), ("pabna", 23.9985, 89.2336),
        ("bogra", 24.8465, 89.3778), ("bhola", 22.6859, 90.6482), ("feni", 23.0232, 91.3841),
    };

    private static readonly (string Name, double Lat, double Lng)[] DhakaAreas =
    {
        ("dhanmondi", 23.7465, 90.3760), ("bashundhara", 23.8135, 90.4255), ("ashulia", 23.8998, 90.3231),
        ("savar", 23.8763, 90.2662), ("mirpur", 23.8069, 90.3687), ("uttara", 23.8759, 90.3795), ("mohammadpur", 23.7655, 90.3589),
    };

    private static readonly HashSet<(double, double)> StandInPoints = new(
        Districts.Concat(DhakaAreas).Append((Name: "dhaka", DhakaCenter.Lat, DhakaCenter.Lng)).Select(d => (Math.Round(d.Lat, 4), Math.Round(d.Lng, 4))));

    /// <summary>True when the listing stands at the middle of its area or district because nobody placed a pin.</summary>
    public static bool IsApproximate(double? lat, double? lng) =>
        lat is not { } a || lng is not { } b || StandInPoints.Contains((Math.Round(a, 4), Math.Round(b, 4)));

    private static (double Lat, double Lng)? PinFrom(CreatePropertyDto dto)
    {
        if (dto.Latitude is not { } lat || dto.Longitude is not { } lng) return null;
        if (lat is < 20.3 or > 26.8 || lng is < 87.9 or > 92.8)
            throw new ValidationException("ম্যাপের পিনটি বাংলাদেশের ভেতরে দিন। / Please put the pin inside Bangladesh.");
        return (lat, lng);
    }

    public static (double Lat, double Lng) ResolveCoordinates(string? city, string? area)
    {
        static string Letters(string? text) => new((text ?? string.Empty).ToLowerInvariant().Where(c => c is >= 'a' and <= 'z').ToArray());

        // The district decides first: Kushtia has a Mirpur too, and Magura a Mohammadpur.
        var cityName = Letters(city);
        foreach (var d in Districts)
            if (cityName.Contains(d.Name)) return (d.Lat, d.Lng);

        var key = $"{area} {city}".ToLowerInvariant();
        foreach (var d in DhakaAreas)
            if (key.Contains(d.Name)) return (d.Lat, d.Lng);
        if (key.Contains("diu")) return (23.8998, 90.3231);

        // Outside Dhaka city some owners write the district in the area field.
        if (!cityName.Contains("dhaka"))
        {
            var areaName = Letters(area);
            foreach (var d in Districts)
                if (areaName.Contains(d.Name)) return (d.Lat, d.Lng);
        }
        return DhakaCenter;
    }
}
