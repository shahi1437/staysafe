using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Community;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// Place lookup (Nominatim) and driving time (OSRM), both free OpenStreetMap services.
/// Results are stored, because the free servers allow only light use.
/// </summary>
public class CommuteService : ICommuteService
{
    private const int MaxListings = 50;
    private const string MapKeyEntry = "setting:barikoi-key";
    private static readonly TimeSpan MapKeyAge = TimeSpan.FromMinutes(5);
    private static readonly HttpClient SharedHttp = new() { Timeout = TimeSpan.FromSeconds(8) };
    private static readonly SemaphoreSlim NominatimGate = new(1, 1);
    private static DateTime _lastNominatimCall = DateTime.MinValue;

    private readonly StaySpaceDbContext _context;
    private readonly IConfiguration _config;
    private readonly ILogger<CommuteService>? _logger;
    private readonly HttpClient _http;
    private static BarikoiClient? _sharedBarikoi;
    private readonly BarikoiClient _barikoi;

    [ActivatorUtilitiesConstructor]
    public CommuteService(StaySpaceDbContext context, IConfiguration config, ILogger<CommuteService> logger)
        : this(context, config, logger, null) { }

    public CommuteService(StaySpaceDbContext context, IConfiguration config, ILogger<CommuteService>? logger, HttpClient? http)
    {
        _context = context;
        _config = config;
        _logger = logger;
        _http = http ?? SharedHttp;
        // One for the whole site, so that its memory and its pause after a refusal count for every visitor.
        _barikoi = http == null ? _sharedBarikoi ??= new BarikoiClient(config, SharedHttp) : new BarikoiClient(config, http);
    }

    public async Task<List<CommutePlaceDto>> FindPlaceAsync(string query, CancellationToken ct = default)
    {
        var text = Text.Clip(query, 100);
        if (text.Length < 2)
            throw new ValidationException("Please type the name of a place.");

        await LoadMapKeyAsync(ct);
        if (await _barikoi.FindAsync(text, ct) is { } exact) return exact;

        var key = $"place:{text.ToLowerInvariant()}";
        var cached = await ReadCacheAsync(key, ct);
        if (cached != null)
            return JsonSerializer.Deserialize<List<CommutePlaceDto>>(cached) ?? new();

        try
        {
            using var doc = await AskNominatimAsync($"search?format=jsonv2&limit=5&countrycodes=bd&q={Uri.EscapeDataString(text)}", ct);
            var places = doc.RootElement.EnumerateArray()
                .Select(e => new CommutePlaceDto
                {
                    Name = Text.Clip(e.GetProperty("display_name").GetString(), 250),
                    Latitude = double.Parse(e.GetProperty("lat").GetString()!, CultureInfo.InvariantCulture),
                    Longitude = double.Parse(e.GetProperty("lon").GetString()!, CultureInfo.InvariantCulture)
                })
                .ToList();
            await WriteCacheAsync(new Dictionary<string, string> { [key] = JsonSerializer.Serialize(places) }, ct);
            return places;
        }
        catch (Exception ex) when (IsServiceFailure(ex, ct))
        {
            _logger?.LogWarning(ex, "Place lookup is unavailable.");
            throw new ValidationException("Place search is busy right now. Please try again, or pick a place from the list.");
        }
    }

    public async Task<CommutePlaceDto?> PlaceAtAsync(double latitude, double longitude, CancellationToken ct = default)
    {
        if (latitude is < 20 or > 27 || longitude is < 87.9 or > 93)
            throw new ValidationException("Please choose a place inside Bangladesh.");
        await LoadMapKeyAsync(ct);
        if (await _barikoi.AtAsync(latitude, longitude, ct) is { } exact) return exact;

        // About a hundred metres: enough for the name of the area, and nobody's doorstep is written down.
        var at = string.Create(CultureInfo.InvariantCulture, $"lat={latitude:0.000}&lon={longitude:0.000}");
        var cached = await ReadCacheAsync($"at:{at}", ct);
        if (cached != null) return JsonSerializer.Deserialize<CommutePlaceDto>(cached);
        try
        {
            using var doc = await AskNominatimAsync($"reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=en&{at}", ct);
            if (!doc.RootElement.TryGetProperty("address", out var address)) return null;
            string? First(params string[] names) => names
                .Select(n => address.TryGetProperty(n, out var v) ? v.GetString() : null).FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));
            var name = Text.Clip(doc.RootElement.GetProperty("display_name").GetString(), 250);
            var place = new CommutePlaceDto
            {
                Name = name,
                Address = name,
                Area = First("neighbourhood", "quarter", "suburb", "village", "hamlet", "town", "city_district", "municipality"),
                District = First("state_district", "county")?.Replace(" District", string.Empty),
                Latitude = latitude,
                Longitude = longitude
            };
            await WriteCacheAsync(new Dictionary<string, string> { [$"at:{at}"] = JsonSerializer.Serialize(place) }, ct);
            return place;
        }
        catch (Exception ex) when (IsServiceFailure(ex, ct))
        {
            _logger?.LogWarning(ex, "The name of a map position is unavailable.");
            return null;
        }
    }

    public async Task<string> MapKeyStatusAsync(CancellationToken ct = default)
    {
        await LoadMapKeyAsync(ct);
        return _barikoi.Key() is { } key ? await _barikoi.CheckAsync(key, ct) : "none";
    }

    public async Task<string> SaveMapKeyAsync(string? key, CancellationToken ct = default)
    {
        var clean = BarikoiClient.Clean(key);
        if (clean?.Length > 300) throw new ValidationException("This does not look like a Barikoi key.");
        var status = clean == null ? "none" : await _barikoi.CheckAsync(clean, ct);
        if (status == "invalid") return status;

        var entry = await _context.GeoCacheEntries.FirstOrDefaultAsync(e => e.CacheKey == MapKeyEntry, ct);
        if (clean == null)
        {
            if (entry != null) _context.GeoCacheEntries.Remove(entry);
        }
        else if (entry == null) _context.GeoCacheEntries.Add(new GeoCacheEntry { CacheKey = MapKeyEntry, Value = Lock(clean) });
        else entry.Value = Lock(clean);
        await _context.SaveChangesAsync(ct);
        _barikoi.SavedKey = clean;
        _barikoi.SavedKeyReadAt = DateTime.UtcNow;
        return status;
    }

    private async Task LoadMapKeyAsync(CancellationToken ct)
    {
        if (DateTime.UtcNow - _barikoi.SavedKeyReadAt < MapKeyAge) return;
        _barikoi.SavedKeyReadAt = DateTime.UtcNow;
        _barikoi.SavedKey = Unlock(await ReadCacheAsync(MapKeyEntry, ct));
    }

    // The key is unreadable in the database and in its backups without the server's own secret.
    private byte[] LockSecret() => SHA256.HashData(Encoding.UTF8.GetBytes(
        "map-key|" + (_config["Jwt:Key"] ?? Environment.GetEnvironmentVariable("JWT_KEY") ?? string.Empty)));

    private string Lock(string text)
    {
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plain = Encoding.UTF8.GetBytes(text);
        var hidden = new byte[plain.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(LockSecret(), tag.Length);
        aes.Encrypt(nonce, plain, hidden, tag);
        return Convert.ToBase64String([.. nonce, .. tag, .. hidden]);
    }

    private string? Unlock(string? stored)
    {
        if (stored == null) return null;
        try
        {
            var all = Convert.FromBase64String(stored);
            if (all.Length < 28) return null;
            var plain = new byte[all.Length - 28];
            using var aes = new AesGcm(LockSecret(), 16);
            aes.Decrypt(all.AsSpan(0, 12), all.AsSpan(28), all.AsSpan(12, 16), plain);
            return Encoding.UTF8.GetString(plain);
        }
        catch (Exception ex) when (ex is FormatException or CryptographicException)
        {
            // The server's secret was changed: the key has to be entered again.
            return null;
        }
    }

    private async Task<JsonDocument> AskNominatimAsync(string path, CancellationToken ct)
    {
        await NominatimGate.WaitAsync(ct);
        try
        {
            // Nominatim allows at most one request per second.
            var wait = _lastNominatimCall.AddMilliseconds(1100) - DateTime.UtcNow;
            if (wait > TimeSpan.Zero) await Task.Delay(wait, ct);
            _lastNominatimCall = DateTime.UtcNow;
            return await GetJsonAsync($"{_config["Maps:NominatimUrl"] ?? "https://nominatim.openstreetmap.org"}/{path}", ct);
        }
        finally
        {
            NominatimGate.Release();
        }
    }

    public async Task<List<CommuteResultDto>> EstimateAsync(CommuteRequestDto request, CancellationToken ct = default)
    {
        if (request.Latitude is < 20 or > 27 || request.Longitude is < 88 or > 93)
            throw new ValidationException("Please choose a destination inside Bangladesh.");

        var ids = request.PropertyIds.Distinct().Take(MaxListings).ToList();
        var listings = await _context.Properties.AsNoTracking()
            .Where(p => ids.Contains(p.Id) && p.IsApproved && !p.IsDeleted && p.Latitude != null && p.Longitude != null)
            .Select(p => new { p.Id, Lat = p.Latitude!.Value, Lng = p.Longitude!.Value })
            .ToListAsync(ct);
        if (listings.Count == 0) return new();

        var destination = Point(request.Latitude, request.Longitude);
        var keys = listings.ToDictionary(l => l.Id, l => $"drive:{Point(l.Lat, l.Lng)}>{destination}");
        var keyList = keys.Values.Distinct().ToList();
        var cached = await _context.GeoCacheEntries.AsNoTracking()
            .Where(e => keyList.Contains(e.CacheKey))
            .ToDictionaryAsync(e => e.CacheKey, e => e.Value, ct);

        var missing = listings.Where(l => !cached.ContainsKey(keys[l.Id])).DistinctBy(l => keys[l.Id]).ToList();
        if (missing.Count > 0)
        {
            try
            {
                var baseUrl = _config["Maps:OsrmUrl"] ?? "https://router.project-osrm.org";
                var points = string.Join(';', missing.Select(l => Point(l.Lat, l.Lng)).Append(destination));
                var sources = string.Join(';', Enumerable.Range(0, missing.Count));
                using var doc = await GetJsonAsync(
                    $"{baseUrl}/table/v1/driving/{points}?sources={sources}&destinations={missing.Count}&annotations=duration,distance", ct);
                var durations = doc.RootElement.GetProperty("durations");
                var distances = doc.RootElement.GetProperty("distances");

                var found = new Dictionary<string, string>();
                for (var i = 0; i < missing.Count; i++)
                {
                    var seconds = durations[i][0];
                    var metres = distances[i][0];
                    if (seconds.ValueKind != JsonValueKind.Number || metres.ValueKind != JsonValueKind.Number) continue;
                    found[keys[missing[i].Id]] = string.Create(CultureInfo.InvariantCulture, $"{metres.GetDouble():0}|{seconds.GetDouble():0}");
                }
                await WriteCacheAsync(found, ct);
                foreach (var (key, value) in found) cached[key] = value;
            }
            catch (Exception ex) when (IsServiceFailure(ex, ct))
            {
                _logger?.LogWarning(ex, "Road distance service is unavailable; using straight-line distance.");
            }
        }

        return listings.Select(l =>
        {
            if (cached.TryGetValue(keys[l.Id], out var value) && value.Split('|') is [var metres, var seconds])
            {
                return new CommuteResultDto
                {
                    PropertyId = l.Id,
                    DistanceKm = Math.Round(double.Parse(metres, CultureInfo.InvariantCulture) / 1000, 1),
                    Minutes = Math.Max(1, (int)Math.Round(double.Parse(seconds, CultureInfo.InvariantCulture) / 60))
                };
            }

            // Roads are usually about a third longer than the straight line; 20 km/h suits city driving.
            var km = EngagementService.HaversineKm(l.Lat, l.Lng, request.Latitude, request.Longitude) * 1.3;
            return new CommuteResultDto
            {
                PropertyId = l.Id,
                DistanceKm = Math.Round(km, 1),
                Minutes = Math.Max(1, (int)Math.Round(km / 20 * 60)),
                IsApproximate = true
            };
        }).ToList();
    }

    private static string Point(double lat, double lng) =>
        string.Create(CultureInfo.InvariantCulture, $"{lng:0.0000},{lat:0.0000}");

    private static bool IsServiceFailure(Exception ex, CancellationToken ct) =>
        !ct.IsCancellationRequested && ex is HttpRequestException or JsonException or KeyNotFoundException
            or InvalidOperationException or FormatException or IndexOutOfRangeException or OperationCanceledException;

    private async Task<JsonDocument> GetJsonAsync(string url, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        // OpenStreetMap asks every application to identify itself.
        request.Headers.TryAddWithoutValidation("User-Agent", _config["Maps:UserAgent"] ?? "rental-listing-site/1.0");
        using var response = await _http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        return JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
    }

    private Task<string?> ReadCacheAsync(string key, CancellationToken ct) =>
        _context.GeoCacheEntries.AsNoTracking().Where(e => e.CacheKey == key).Select(e => e.Value).FirstOrDefaultAsync(ct);

    private async Task WriteCacheAsync(Dictionary<string, string> entries, CancellationToken ct)
    {
        var usable = entries.Where(e => e.Key.Length <= 200 && e.Value.Length <= 4000).ToList();
        if (usable.Count == 0) return;
        _context.GeoCacheEntries.AddRange(usable.Select(e => new GeoCacheEntry { CacheKey = e.Key, Value = e.Value }));
        try
        {
            await _context.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Someone else stored the same lookup a moment earlier.
            _context.ChangeTracker.Clear();
        }
    }
}
