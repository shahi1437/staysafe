using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;
using StaySpace.Domain.Entities.Roadmap;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class RoadmapInsightsService : IRoadmapInsightsService
{
    private readonly StaySpaceDbContext _context;

    private static readonly string[] SuspiciousKeywords =
    {
        "send advance", "bkash first", "nagad first", "urgent advance", "no visit allowed",
        "pay before visit", "token money first", "western union", "wire transfer"
    };

    private static readonly Dictionary<string, (string Name, double Lat, double Lng)> KnownDestinations = new(StringComparer.OrdinalIgnoreCase)
    {
        ["diu"] = ("Daffodil International University (Ashulia)", 23.8769, 90.3201),
        ["du"] = ("University of Dhaka (Shahbagh)", 23.7340, 90.3928),
        ["buet"] = ("BUET (Palashi, Dhaka)", 23.7266, 90.3927),
        ["nsu"] = ("North South University (Bashundhara)", 23.8151, 90.4255),
        ["motijheel"] = ("Motijheel Commercial Area", 23.7330, 90.4172),
        ["gulshan"] = ("Gulshan 2 Circle", 23.7949, 90.4144)
    };

    public RoadmapInsightsService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<List<ScamRiskReportDto>> AnalyzeListingsForScamRiskAsync(CancellationToken ct = default)
    {
        var props = await _context.Properties
            .AsNoTracking()
            .Where(p => !p.IsDeleted && p.IsActive)
            .ToListAsync(ct);

        // Compute area medians for rent anomaly detection
        var areaMedians = props
            .GroupBy(p => (p.Area ?? string.Empty).Trim().ToLowerInvariant())
            .Where(g => g.Count() >= 2)
            .ToDictionary(g => g.Key, g => ComputeMedian(g.Select(x => x.BaseRent).ToList()));

        // Detect duplicate cover image URLs across distinct properties
        var imageUsageCounts = props
            .Where(p => !string.IsNullOrWhiteSpace(p.CoverImageUrl))
            .GroupBy(p => p.CoverImageUrl!.Trim(), StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.Count(), StringComparer.OrdinalIgnoreCase);

        var reports = new List<ScamRiskReportDto>();
        foreach (var p in props)
        {
            int score = 0;
            var indicators = new List<string>();

            if (!string.IsNullOrWhiteSpace(p.CoverImageUrl) &&
                imageUsageCounts.TryGetValue(p.CoverImageUrl.Trim(), out var imgCount) &&
                imgCount > 1)
            {
                score += 30;
                indicators.Add($"Cover image URL is reused across {imgCount} listings (duplicate media signal).");
            }

            var areaKey = (p.Area ?? string.Empty).Trim().ToLowerInvariant();
            if (areaMedians.TryGetValue(areaKey, out var median) && median > 0 && p.BaseRent < median * 0.50m)
            {
                score += 35;
                indicators.Add($"Rent (BDT {p.BaseRent:N0}) is >50% below area median (BDT {median:N0}).");
            }

            var text = $"{p.Title} {p.Description} {p.TermsAndConditions}".ToLowerInvariant();
            var matchedKw = SuspiciousKeywords.Where(kw => text.Contains(kw, StringComparison.Ordinal)).ToList();
            if (matchedKw.Count > 0)
            {
                score += Math.Min(45, matchedKw.Count * 25);
                indicators.Add($"Suspicious advance-payment phrase(s) detected: {string.Join(", ", matchedKw)}.");
            }

            score = Math.Clamp(score, 0, 100);
            if (score > 0)
            {
                reports.Add(new ScamRiskReportDto
                {
                    PropertyId = p.Id,
                    PropertyTitle = p.Title,
                    Area = $"{p.Area}, {p.City}",
                    BaseRent = p.BaseRent,
                    RiskScore = score,
                    RiskLevel = score >= 60 ? "High" : score >= 30 ? "Medium" : "Low",
                    Indicators = indicators
                });
            }
        }

        return reports.OrderByDescending(r => r.RiskScore).ToList();
    }

    public async Task<List<AreaRentalIndexDto>> GetAreaRentalIndexAsync(int minSampleSize = 2, CancellationToken ct = default)
    {
        var threshold = Math.Clamp(minSampleSize, 1, 20);
        var props = await _context.Properties
            .AsNoTracking()
            .Where(p => !p.IsDeleted && p.IsApproved && p.IsActive && p.BaseRent > 0)
            .Select(p => new { p.Area, p.City, p.BaseRent })
            .ToListAsync(ct);

        var period = DateTime.UtcNow.ToString("MMMM yyyy");
        return props
            .GroupBy(p => new { Area = p.Area.Trim(), City = p.City.Trim() })
            .OrderByDescending(g => g.Count())
            .ThenBy(g => g.Key.Area)
            .Select(g =>
            {
                var rents = g.Select(x => x.BaseRent).OrderBy(x => x).ToList();
                var sufficient = rents.Count >= threshold;
                return new AreaRentalIndexDto
                {
                    Area = g.Key.Area,
                    City = g.Key.City,
                    ListingCount = rents.Count,
                    HasSufficientData = sufficient,
                    MedianRentBdt = sufficient ? ComputeMedian(rents) : null,
                    MinRentBdt = sufficient ? rents.First() : null,
                    MaxRentBdt = sufficient ? rents.Last() : null,
                    PeriodLabel = period
                };
            })
            .ToList();
    }

    public async Task<UpsertRoommateProfileDto?> GetMyRoommateProfileAsync(Guid userId, CancellationToken ct = default)
    {
        var p = await _context.RoommateProfiles.AsNoTracking().FirstOrDefaultAsync(r => r.UserId == userId && !r.IsDeleted, ct);
        if (p == null) return null;
        return new UpsertRoommateProfileDto
        {
            IsOptedIn = p.IsOptedIn,
            PreferredArea = p.PreferredArea,
            MaxBudget = p.MaxBudget,
            SleepSchedule = p.SleepSchedule,
            FoodPreference = p.FoodPreference,
            SmokingPolicy = p.SmokingPolicy,
            StudyWorkMode = p.StudyWorkMode,
            CleanlinessLevel = p.CleanlinessLevel,
            Bio = p.Bio
        };
    }

    public async Task<UpsertRoommateProfileDto> UpsertRoommateProfileAsync(Guid userId, UpsertRoommateProfileDto dto, CancellationToken ct = default)
    {
        if (dto == null || dto.MaxBudget <= 0)
            throw new ValidationException("Valid max budget is required.");
        if (dto.CleanlinessLevel < 1 || dto.CleanlinessLevel > 5)
            throw new ValidationException("Cleanliness level must be between 1 and 5.");

        var existing = await _context.RoommateProfiles.FirstOrDefaultAsync(r => r.UserId == userId && !r.IsDeleted, ct);
        if (existing == null)
        {
            existing = new RoommateProfile { UserId = userId };
            _context.RoommateProfiles.Add(existing);
        }

        existing.IsOptedIn = dto.IsOptedIn;
        existing.PreferredArea = string.IsNullOrWhiteSpace(dto.PreferredArea) ? "Dhaka" : dto.PreferredArea.Trim();
        existing.MaxBudget = dto.MaxBudget;
        existing.SleepSchedule = dto.SleepSchedule.Trim();
        existing.FoodPreference = dto.FoodPreference.Trim();
        existing.SmokingPolicy = dto.SmokingPolicy.Trim();
        existing.StudyWorkMode = dto.StudyWorkMode.Trim();
        existing.CleanlinessLevel = dto.CleanlinessLevel;
        existing.Bio = string.IsNullOrWhiteSpace(dto.Bio) ? null : dto.Bio.Trim();
        existing.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);
        return dto;
    }

    public async Task<List<RoommateMatchDto>> FindRoommateMatchesAsync(Guid userId, CancellationToken ct = default)
    {
        var me = await _context.RoommateProfiles.AsNoTracking().FirstOrDefaultAsync(r => r.UserId == userId && !r.IsDeleted, ct);
        if (me == null || !me.IsOptedIn)
            return new List<RoommateMatchDto>();

        var candidates = await _context.RoommateProfiles
            .AsNoTracking()
            .Include(r => r.User)
            .Where(r => r.UserId != userId && r.IsOptedIn && !r.IsDeleted && !r.User.IsDeleted)
            .Take(50)
            .ToListAsync(ct);

        var matches = new List<RoommateMatchDto>();
        foreach (var c in candidates)
        {
            var (score, breakdown) = ComputeCompatibility(me, c);
            var firstName = (c.User.FullName ?? "Member").Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "Member";
            matches.Add(new RoommateMatchDto
            {
                ProfileId = c.Id,
                DisplayName = firstName,
                PreferredArea = c.PreferredArea,
                MaxBudget = c.MaxBudget,
                SleepSchedule = c.SleepSchedule,
                FoodPreference = c.FoodPreference,
                SmokingPolicy = c.SmokingPolicy,
                StudyWorkMode = c.StudyWorkMode,
                CleanlinessLevel = c.CleanlinessLevel,
                Bio = c.Bio,
                CompatibilityScore = score,
                ScoreBreakdown = breakdown
            });
        }

        return matches.OrderByDescending(m => m.CompatibilityScore).ToList();
    }

    public async Task<List<CommuteEstimateDto>> EstimateCommutesAsync(
        string destinationKey,
        double? customLat,
        double? customLng,
        CancellationToken ct = default)
    {
        string destName;
        double destLat;
        double destLng;

        if (customLat.HasValue && customLng.HasValue &&
            customLat.Value is >= -90 and <= 90 &&
            customLng.Value is >= -180 and <= 180)
        {
            destName = string.IsNullOrWhiteSpace(destinationKey) ? "Custom Destination" : destinationKey.Trim();
            destLat = customLat.Value;
            destLng = customLng.Value;
        }
        else if (KnownDestinations.TryGetValue((destinationKey ?? "diu").Trim(), out var preset))
        {
            destName = preset.Name;
            destLat = preset.Lat;
            destLng = preset.Lng;
        }
        else
        {
            var presetDiu = KnownDestinations["diu"];
            destName = presetDiu.Name;
            destLat = presetDiu.Lat;
            destLng = presetDiu.Lng;
        }

        var props = await _context.Properties
            .AsNoTracking()
            .Where(p => !p.IsDeleted && p.IsApproved && p.IsActive && p.Latitude.HasValue && p.Longitude.HasValue)
            .ToListAsync(ct);

        // Haversine road-factor estimate (graceful zero-rate-limit fallback compatible with OSRM/Nominatim)
        return props.Select(p =>
        {
            var straightKm = EngagementService.HaversineKm(p.Latitude!.Value, p.Longitude!.Value, destLat, destLng);
            var roadKm = Math.Round(straightKm * 1.28, 2);
            var driveMins = Math.Max(5, (int)Math.Round(roadKm / 22.0 * 60.0)); // Dhaka realistic avg ~22 km/h
            var transitMins = Math.Max(8, (int)Math.Round(roadKm / 14.0 * 60.0));
            return new CommuteEstimateDto
            {
                PropertyId = p.Id,
                PropertyTitle = p.Title,
                Area = $"{p.Area}, {p.City}",
                BaseRent = p.BaseRent,
                DestinationName = destName,
                DistanceKm = roadKm,
                EstimatedDriveMinutes = driveMins,
                EstimatedTransitMinutes = transitMins,
                Source = "RoadFactorEstimate"
            };
        })
        .OrderBy(e => e.DistanceKm)
        .Take(25)
        .ToList();
    }

    private static (int Score, List<string> Breakdown) ComputeCompatibility(RoommateProfile a, RoommateProfile b)
    {
        int score = 0;
        var notes = new List<string>();

        if (a.SmokingPolicy.Equals(b.SmokingPolicy, StringComparison.OrdinalIgnoreCase))
        {
            score += 25; notes.Add("Smoking policy match (+25)");
        }
        if (a.SleepSchedule.Equals(b.SleepSchedule, StringComparison.OrdinalIgnoreCase) || a.SleepSchedule == "Flexible" || b.SleepSchedule == "Flexible")
        {
            score += 20; notes.Add("Sleep schedule compatible (+20)");
        }
        if (a.FoodPreference.Equals(b.FoodPreference, StringComparison.OrdinalIgnoreCase) || a.FoodPreference == "Any" || b.FoodPreference == "Any")
        {
            score += 15; notes.Add("Food preference compatible (+15)");
        }
        if (a.StudyWorkMode.Equals(b.StudyWorkMode, StringComparison.OrdinalIgnoreCase))
        {
            score += 15; notes.Add("Study/work rhythm match (+15)");
        }
        var cleanDiff = Math.Abs(a.CleanlinessLevel - b.CleanlinessLevel);
        var cleanPts = Math.Max(0, 15 - cleanDiff * 5);
        score += cleanPts;
        if (cleanPts > 0) notes.Add($"Cleanliness alignment (+{cleanPts})");

        if (a.PreferredArea.Equals(b.PreferredArea, StringComparison.OrdinalIgnoreCase))
        {
            score += 10; notes.Add("Same preferred area (+10)");
        }

        return (Math.Clamp(score, 0, 100), notes);
    }

    private static decimal ComputeMedian(List<decimal> values)
    {
        if (values.Count == 0) return 0;
        var sorted = values.OrderBy(v => v).ToList();
        int mid = sorted.Count / 2;
        return sorted.Count % 2 == 1 ? sorted[mid] : Math.Round((sorted[mid - 1] + sorted[mid]) / 2m, 2);
    }
}
