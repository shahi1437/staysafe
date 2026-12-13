using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Community;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// Points an administrator at listings worth a closer look. It never hides or rejects a listing by itself.
/// </summary>
public partial class ScamDetectionService : IScamDetectionService
{
    private const int SamePhotoDistance = 4;
    private const int MaxNewHashesPerScan = 150;

    private readonly StaySpaceDbContext _context;

    public ScamDetectionService(StaySpaceDbContext context) => _context = context;

    [GeneratedRegex(@"advance\s+(?:payment|money|bkash|rent)\s+(?:before|first|required|only)|pay(?:ment)?\s+(?:in\s+advance|before\s+(?:visit|seeing|viewing))|send\s+(?:money|advance)|(?:bkash|nagad|rocket)\s+(?:first|advance|before)|without\s+(?:visit|seeing)|booking\s+money\s+first|অগ্রিম\s*(?:টাকা|পেমেন্ট)?\s*(?:পাঠ|বিকাশ|নগদ|দিলে|আগে)|(?:বিকাশ|নগদ|রকেট)(?:ে|এ)?\s*(?:আগে|অগ্রিম|টাকা\s*পাঠ)|না\s*দেখে|দেখার\s*আগে", RegexOptions.IgnoreCase)]
    private static partial Regex PressurePhrases();

    /// <summary>Stock photos the site itself puts on listings without a picture; sharing them means nothing.</summary>
    private static bool IsStockPhoto(string url) =>
        url.Contains("photo-1555854877-bab0e564b8d5") || url.Contains("photo-1560448204-e02f11c3d0e2");

    public static string? FindPressurePhrase(string? text)
    {
        var match = PressurePhrases().Match(text ?? string.Empty);
        return match.Success ? match.Value.Trim() : null;
    }

    public async Task<List<ScamFlagDto>> ScanAsync(string webRootPath, CancellationToken ct = default)
    {
        var listings = await _context.Properties.AsNoTracking()
            .Where(p => !p.IsDeleted)
            .Select(p => new
            {
                p.Id, p.OwnerId, OwnerName = p.Owner.FullName, p.Title, p.Description, p.TermsAndConditions,
                p.Area, p.City, p.RentalTarget, p.BaseRent, p.IsApproved, p.CoverImageUrl,
                Images = p.Images.Where(i => !i.IsDeleted).Select(i => i.ImageUrl).ToList()
            })
            .ToListAsync(ct);

        var photos = listings.ToDictionary(
            l => l.Id,
            l => l.Images.Append(l.CoverImageUrl ?? string.Empty).Where(u => u.Length > 0 && !IsStockPhoto(u)).Distinct().ToList());
        var hashes = await GetHashesAsync(webRootPath, photos.Values.SelectMany(p => p).Distinct().ToList(), ct);
        var rents = await RentInsightService.LoadRentsAsync(_context, ct);

        // Exact link matches cover photos hosted elsewhere; the hash covers re-uploaded copies.
        var byUrl = photos.SelectMany(p => p.Value.Select(url => (Url: url, Id: p.Key))).ToLookup(x => x.Url, x => x.Id);
        var hashed = photos.SelectMany(p => p.Value.Where(hashes.ContainsKey).Select(url => (Hash: hashes[url], Id: p.Key))).ToList();
        var byId = listings.ToDictionary(l => l.Id);

        var flags = new List<ScamFlagDto>();
        foreach (var listing in listings)
        {
            var reasons = new List<ScamReasonDto>();
            var score = 0;

            var twins = photos[listing.Id].SelectMany(url => byUrl[url])
                .Concat(photos[listing.Id].Where(hashes.ContainsKey).SelectMany(url =>
                    hashed.Where(h => ListingImageTool.Distance(h.Hash, hashes[url]) <= SamePhotoDistance).Select(h => h.Id)))
                .Where(id => id != listing.Id)
                .Distinct()
                .Select(id => byId[id])
                .ToList();
            if (twins.Count > 0)
            {
                var otherOwner = twins.Any(t => t.OwnerId != listing.OwnerId);
                score += otherOwner ? 50 : 15;
                reasons.Add(new(otherOwner ? "PHOTO_OTHER_OWNER" : "PHOTO_SAME_OWNER",
                    string.Join(", ", twins.Take(3).Select(t => t.Title))));
            }

            var typical = RentInsightService.FindTypicalRent(rents, listing.Id, listing.Area, listing.City, listing.RentalTarget);
            if (listing.BaseRent > 0 && RentInsightService.IsUnusuallyLow(listing.BaseRent, typical.Median))
            {
                score += 30;
                reasons.Add(new("PRICE_LOW", $"৳{listing.BaseRent:0} / ৳{typical.Median:0} ({typical.Place}, n={typical.Sample})"));
            }

            var phrase = FindPressurePhrase($"{listing.Title}\n{listing.Description}\n{listing.TermsAndConditions}");
            if (phrase != null)
            {
                score += 35;
                reasons.Add(new("ADVANCE_PAYMENT", phrase));
            }

            if (reasons.Count == 0) continue;
            flags.Add(new ScamFlagDto
            {
                PropertyId = listing.Id,
                Title = listing.Title,
                OwnerName = listing.OwnerName,
                Area = listing.Area,
                City = listing.City,
                BaseRent = listing.BaseRent,
                IsApproved = listing.IsApproved,
                RiskScore = Math.Min(100, score),
                Reasons = reasons
            });
        }

        return flags.OrderByDescending(f => f.RiskScore).ThenBy(f => f.Title).ToList();
    }

    private async Task<Dictionary<string, long>> GetHashesAsync(string webRootPath, List<string> urls, CancellationToken ct)
    {
        var known = await _context.ImageFingerprints.AsNoTracking()
            .ToDictionaryAsync(f => f.ImageUrl, f => f.Hash, ct);

        var added = 0;
        foreach (var url in urls.Where(u => !known.ContainsKey(u)))
        {
            // Large backlogs are worked through over several scans so one request never runs too long.
            if (added >= MaxNewHashesPerScan) break;
            var path = ListingImageTool.ResolveLocalPath(webRootPath, url);
            if (path == null) continue;
            var hash = ListingImageTool.ComputeHash(path);
            if (hash == null) continue;
            known[url] = hash.Value;
            _context.ImageFingerprints.Add(new ImageFingerprint { ImageUrl = url, Hash = hash.Value });
            added++;
        }
        if (added > 0)
        {
            try
            {
                await _context.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                // Another scan stored the same photos first; the hashes in memory are still right.
                _context.ChangeTracker.Clear();
            }
        }
        return known;
    }
}
