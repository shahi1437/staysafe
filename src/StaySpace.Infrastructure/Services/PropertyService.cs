using Microsoft.EntityFrameworkCore;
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
            HouseHoldingNumber = isOwnerOrAdmin || viewerId.HasValue ? property.HouseHoldingNumber : null,
            Latitude = property.Latitude,
            Longitude = property.Longitude,
            FlatSizeSqFt = property.FlatSizeSqFt,
            RoomCount = Math.Max(property.RoomCount, property.Rooms.Count),
            BaseRent = property.BaseRent,
            GasBill = property.GasBill,
            WaterBill = property.WaterBill,
            TermsAndConditions = property.TermsAndConditions,
            CoverImageUrl = property.CoverImageUrl,
            IsVerified = property.IsVerified,
            IsApproved = property.IsApproved,
            IsActive = property.IsActive,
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
            RoomCount = Math.Max(p.RoomCount, p.Rooms.Count),
            BaseRent = p.BaseRent,
            GasBill = p.GasBill,
            WaterBill = p.WaterBill,
            TermsAndConditions = p.TermsAndConditions,
            CoverImageUrl = p.CoverImageUrl,
            IsVerified = p.IsVerified,
            IsApproved = p.IsApproved,
            IsActive = p.IsActive,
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
        ValidatePropertyDto(dto);

        var totalFloors = Math.Max(1, dto.TotalFloors);
        var totalRooms = Math.Max(1, dto.TotalRooms);
        var sanitizedImageUrls = dto.ImageUrls
            .Where(u => !string.IsNullOrWhiteSpace(u))
            .Select(SanitizePublicImageUrl)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        var coverUrl = sanitizedImageUrls.FirstOrDefault()
                       ?? (string.IsNullOrWhiteSpace(dto.CoverImageUrl) ? null : SanitizePublicImageUrl(dto.CoverImageUrl));

        var (lat, lng) = ResolveCoordinates(dto.City, dto.Area);

        var property = new Property
        {
            OwnerId = ownerId,
            Title = dto.Title.Trim(),
            Description = dto.Description.Trim(),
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

        for (int i = 0; i < sanitizedImageUrls.Count; i++)
        {
            property.Images.Add(new PropertyImage
            {
                Property = property,
                ImageUrl = sanitizedImageUrls[i],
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
        ValidatePropertyDto(dto);

        var property = await _context.Properties
            .Include(p => p.PropertyAmenities)
            .Include(p => p.Images)
            .Include(p => p.Buildings)
            .FirstOrDefaultAsync(p => p.Id == propertyId && !p.IsDeleted, ct);

        if (property == null) return false;
        if (!isAdmin && property.OwnerId != actorId) return false;

        var newCity = dto.City.Trim();
        var newArea = dto.Area.Trim();
        var locationChanged = !string.Equals(property.City, newCity, StringComparison.OrdinalIgnoreCase) ||
                              !string.Equals(property.Area, newArea, StringComparison.OrdinalIgnoreCase);

        property.Title = dto.Title.Trim();
        property.Description = dto.Description.Trim();
        property.PropertyType = dto.PropertyType;
        property.GenderTarget = dto.GenderTarget;
        property.RentalTarget = dto.RentalTarget;
        property.Address = dto.Address.Trim();
        property.Area = newArea;
        property.City = newCity;
        property.HouseHoldingNumber = dto.HouseHoldingNumber?.Trim();
        if (locationChanged || !property.Latitude.HasValue || !property.Longitude.HasValue)
        {
            var (lat, lng) = ResolveCoordinates(newCity, newArea);
            property.Latitude = lat;
            property.Longitude = lng;
        }
        property.FlatSizeSqFt = dto.FlatSizeSqFt;
        if (dto.TotalRooms > 0) property.RoomCount = dto.TotalRooms;
        if (dto.TotalFloors > 0 && property.Buildings.Count > 0)
        {
            foreach (var b in property.Buildings)
            {
                b.TotalFloors = dto.TotalFloors;
                b.UpdatedAt = DateTime.UtcNow;
            }
        }
        property.BaseRent = dto.BaseRent;
        property.GasBill = dto.GasBill;
        property.WaterBill = dto.WaterBill;
        property.TermsAndConditions = dto.TermsAndConditions?.Trim();
        property.UpdatedAt = DateTime.UtcNow;

        var sanitizedImageUrls = dto.ImageUrls
            .Where(u => !string.IsNullOrWhiteSpace(u))
            .Select(SanitizePublicImageUrl)
            .ToList();

        if (sanitizedImageUrls.Count > 0)
        {
            _context.PropertyImages.RemoveRange(property.Images);
            property.CoverImageUrl = sanitizedImageUrls[0];
            for (int i = 0; i < sanitizedImageUrls.Count; i++)
            {
                _context.PropertyImages.Add(new PropertyImage
                {
                    PropertyId = property.Id,
                    ImageUrl = sanitizedImageUrls[i],
                    IsFeatured = i == 0,
                    DisplayOrder = i
                });
            }
        }
        else if (!string.IsNullOrWhiteSpace(dto.CoverImageUrl))
        {
            property.CoverImageUrl = SanitizePublicImageUrl(dto.CoverImageUrl);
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

    private async Task SyncAmenitiesAsync(Property property, List<string> amenityNames, CancellationToken ct)
    {
        var normalizedNames = (amenityNames ?? new List<string>())
            .Where(a => !string.IsNullOrWhiteSpace(a))
            .Select(a => AmenitySynonyms.TryGetValue(a.Trim(), out var canonical) ? canonical : a.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var allDbAmenities = await _context.Amenities.ToListAsync(ct);
        var desiredAmenityIds = new HashSet<Guid>();
        var desiredAmenities = new List<Amenity>();

        foreach (var name in normalizedNames)
        {
            var match = allDbAmenities.FirstOrDefault(a => a.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            if (match == null)
            {
                match = new Amenity { Name = name, Icon = "CheckCircle2", Category = "Facility" };
                _context.Amenities.Add(match);
                allDbAmenities.Add(match);
            }
            if (desiredAmenityIds.Add(match.Id))
            {
                desiredAmenities.Add(match);
            }
        }

        // Remove amenities that were unselected
        var existingLinks = property.PropertyAmenities.ToList();
        var existingAmenityIds = new HashSet<Guid>();
        foreach (var link in existingLinks)
        {
            if (!desiredAmenityIds.Contains(link.AmenityId))
            {
                _context.PropertyAmenities.Remove(link);
                property.PropertyAmenities.Remove(link);
            }
            else
            {
                existingAmenityIds.Add(link.AmenityId);
            }
        }

        // Explicitly add only new PropertyAmenity rows via DbSet so EF Core marks them Added (INSERT), never Modified (UPDATE)
        foreach (var amenity in desiredAmenities)
        {
            if (!existingAmenityIds.Contains(amenity.Id))
            {
                _context.PropertyAmenities.Add(new PropertyAmenity
                {
                    Property = property,
                    Amenity = amenity
                });
            }
        }
    }

    private static void ValidatePropertyDto(CreatePropertyDto dto)
    {
        if (dto == null)
            throw new ValidationException("Property payload is required.");
        if (string.IsNullOrWhiteSpace(dto.Title) || dto.Title.Trim().Length < 3)
            throw new ValidationException("Property title must be at least 3 characters.");
        if (string.IsNullOrWhiteSpace(dto.Address))
            throw new ValidationException("Property address is required.");
        if (string.IsNullOrWhiteSpace(dto.Area))
            throw new ValidationException("Property area is required.");
        if (string.IsNullOrWhiteSpace(dto.City))
            throw new ValidationException("Property city is required.");
        if (dto.BaseRent <= 0)
            throw new ValidationException("Base rent must be greater than zero.");
        if (dto.GasBill < 0 || dto.WaterBill < 0)
            throw new ValidationException("Gas and water bills cannot be negative.");
        if (dto.FlatSizeSqFt.HasValue && dto.FlatSizeSqFt.Value <= 0)
            throw new ValidationException("Flat size (sq ft) must be greater than zero.");

        ValidateLocationConsistency(dto.Area.Trim(), dto.City.Trim());
    }

    private static readonly (string AreaKeyword, string[] ValidCities, string ExpectedCityLabel)[] KnownAreaCityRules =
    {
        ("dhanmondi", new[] { "dhaka" }, "Dhaka"),
        ("mirpur", new[] { "dhaka" }, "Dhaka"),
        ("uttara", new[] { "dhaka" }, "Dhaka"),
        ("bashundhara", new[] { "dhaka" }, "Dhaka"),
        ("mohammadpur", new[] { "dhaka" }, "Dhaka"),
        ("banani", new[] { "dhaka" }, "Dhaka"),
        ("gulshan", new[] { "dhaka" }, "Dhaka"),
        ("badda", new[] { "dhaka" }, "Dhaka"),
        ("motijheel", new[] { "dhaka" }, "Dhaka"),
        ("ashulia", new[] { "dhaka", "savar" }, "Dhaka / Savar"),
        ("savar", new[] { "dhaka", "savar" }, "Dhaka / Savar"),
        ("nasirabad", new[] { "chattogram", "chittagong" }, "Chattogram"),
        ("agrabad", new[] { "chattogram", "chittagong" }, "Chattogram"),
        ("akhalia", new[] { "sylhet" }, "Sylhet"),
        ("zindabazar", new[] { "sylhet" }, "Sylhet"),
        ("binodpur", new[] { "rajshahi" }, "Rajshahi")
    };

    private static void ValidateLocationConsistency(string area, string city)
    {
        var areaLower = area.ToLowerInvariant();
        var cityLower = city.ToLowerInvariant();

        foreach (var rule in KnownAreaCityRules)
        {
            if (areaLower.Contains(rule.AreaKeyword, StringComparison.Ordinal))
            {
                bool matchesCity = rule.ValidCities.Any(valid => cityLower.Contains(valid, StringComparison.Ordinal));
                if (!matchesCity)
                {
                    throw new ValidationException(
                        $"Location mismatch: area '{area}' belongs to {rule.ExpectedCityLabel}, not '{city}'. Please select the matching city/district.");
                }
                break;
            }
        }
    }

    private static string SanitizePublicImageUrl(string rawUrl)
    {
        var trimmed = rawUrl.Trim();
        if (trimmed.StartsWith("/uploads/properties/", StringComparison.OrdinalIgnoreCase))
            return trimmed;
        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp))
            return trimmed;

        throw new ValidationException("Property image URLs must be uploaded property photos or valid HTTP(S) URLs.");
    }

    public static (double Lat, double Lng) ResolveCoordinates(string? city, string? area)
    {
        var key = $"{area} {city}".ToLowerInvariant();
        if (key.Contains("dhanmondi")) return (23.7465, 90.3760);
        if (key.Contains("bashundhara")) return (23.8135, 90.4255);
        if (key.Contains("banani")) return (23.7937, 90.4066);
        if (key.Contains("gulshan")) return (23.7925, 90.4078);
        if (key.Contains("badda")) return (23.7805, 90.4267);
        if (key.Contains("savar") || key.Contains("ashulia") || key.Contains("diu")) return (23.8763, 90.2662);
        if (key.Contains("mirpur")) return (23.8069, 90.3687);
        if (key.Contains("uttara")) return (23.8759, 90.3795);
        if (key.Contains("mohammadpur")) return (23.7655, 90.3589);
        if (key.Contains("tangail")) return (24.2513, 89.9167);
        if (key.Contains("gazipur")) return (23.9999, 90.4203);
        if (key.Contains("narayanganj")) return (23.6238, 90.5000);
        if (key.Contains("chattogram") || key.Contains("chittagong") || key.Contains("gec")) return (22.3569, 91.8211);
        if (key.Contains("cox")) return (21.4272, 92.0058);
        if (key.Contains("rajshahi") || key.Contains("binodpur")) return (24.3694, 88.6241);
        if (key.Contains("bogura") || key.Contains("bogra")) return (24.8465, 89.3773);
        if (key.Contains("sylhet") || key.Contains("akhalia")) return (24.9182, 91.8309);
        if (key.Contains("khulna")) return (22.8456, 89.5403);
        if (key.Contains("jessore") || key.Contains("jashore")) return (23.1664, 89.2081);
        if (key.Contains("mymensingh")) return (24.7471, 90.4203);
        if (key.Contains("barishal")) return (22.7010, 90.3535);
        if (key.Contains("rangpur")) return (25.7439, 89.2752);
        if (key.Contains("cumilla") || key.Contains("comilla")) return (23.4607, 91.1809);
        return (23.7808, 90.4071); // Dhaka center fallback
    }
}
