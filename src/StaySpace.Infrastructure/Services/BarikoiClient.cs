using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// Barikoi, the Bangladeshi map service. It answers only when a key is set, and null means
/// "ask the free map instead": no key, quota used up, service down or nothing found.
/// </summary>
public sealed class BarikoiClient
{
    /// <summary>The key may also stand alone in this file beside the application, so that nobody has to edit the settings file.</summary>
    public const string KeyFile = "barikoi-key.txt";
    private static readonly TimeSpan PauseAfterRefusal = TimeSpan.FromMinutes(10);

    private readonly IConfiguration _config;
    private readonly HttpClient _http;
    private readonly string _folder;
    // Kept in memory for a day only: saves the monthly quota without building a copy of their data.
    private readonly MemoryCache _cache = new(new MemoryCacheOptions { SizeLimit = 3000 });
    // Searching and naming a point count separately: a plan may allow one and not the other.
    private readonly ConcurrentDictionary<string, DateTime> _pausedUntil = new();
    private volatile bool _bangla = true;

    /// <summary>The key saved in the admin panel. It comes before the settings file.</summary>
    public string? SavedKey { get; set; }
    public DateTime SavedKeyReadAt { get; set; } = DateTime.MinValue;

    public BarikoiClient(IConfiguration config, HttpClient http, string? folder = null)
    {
        _config = config;
        _http = http;
        _folder = folder ?? AppContext.BaseDirectory;
    }

    public static string? Clean(string? key)
    {
        key = key?.Trim().Trim('"', '\'', '\uFEFF').Trim();
        return string.IsNullOrEmpty(key) ? null : key;
    }

    public string? Key()
    {
        if (Clean(SavedKey) is { } saved) return saved;
        var key = _config["Maps:BarikoiKey"];
        if (string.IsNullOrWhiteSpace(key))
        {
            try
            {
                var path = Path.Combine(_folder, KeyFile);
                key = File.Exists(path) ? File.ReadAllText(path) : null;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return null;
            }
        }
        return Clean(key);
    }

    /// <summary>Asks once with this key. Answers "ok", "invalid", "quota", "unreachable" or the refused status.</summary>
    public async Task<string> CheckAsync(string key, CancellationToken ct)
    {
        _pausedUntil.Clear();
        try
        {
            foreach (var bangla in new[] { true, false })
            {
                using var response = await _http.GetAsync(
                    $"https://barikoi.xyz/v2/api/search/autocomplete/place?q=Khagan{(bangla ? "&bangla=true" : "")}&api_key={Uri.EscapeDataString(key)}", ct);
                if (response.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
                    if (doc.RootElement.ValueKind != JsonValueKind.Object) return "unexpected";
                    _bangla = bangla;
                    return "ok";
                }
                if ((int)response.StatusCode is 401 or 429) return (int)response.StatusCode == 401 ? "invalid" : "quota";
                // Perhaps only the Bangla names are outside the plan: ask once more without them.
                if (!bangla) return $"refused {(int)response.StatusCode}";
            }
        }
        catch (JsonException)
        {
            return "unexpected";
        }
        catch (Exception ex) when (!ct.IsCancellationRequested && ex is HttpRequestException or OperationCanceledException)
        {
            return "unreachable";
        }
        return "unexpected";
    }

    public async Task<List<CommutePlaceDto>?> FindAsync(string text, CancellationToken ct)
    {
        using var doc = await GetAsync($"find:{text.ToLowerInvariant()}", $"autocomplete/place?q={Uri.EscapeDataString(text)}{(_bangla ? "&bangla=true" : "")}", ct);
        if (doc == null || !doc.RootElement.TryGetProperty("places", out var list) || list.ValueKind != JsonValueKind.Array) return null;
        var places = list.EnumerateArray()
            .Select(e => Place(e, Number(e, "latitude"), Number(e, "longitude")))
            .OfType<CommutePlaceDto>().Take(6).ToList();
        return places.Count == 0 ? null : places;
    }

    public async Task<CommutePlaceDto?> AtAsync(double lat, double lng, CancellationToken ct)
    {
        var at = string.Create(CultureInfo.InvariantCulture, $"longitude={lng:0.0000}&latitude={lat:0.0000}");
        using var doc = await GetAsync($"at:{at}", $"reverse/geocode?{at}&district=true&area=true{(_bangla ? "&bangla=true" : "")}", ct);
        return doc != null && doc.RootElement.TryGetProperty("place", out var e) && e.ValueKind == JsonValueKind.Object ? Place(e, lat, lng) : null;
    }

    private static CommutePlaceDto? Place(JsonElement e, double? lat, double? lng)
    {
        var address = String(e, "address");
        var bangla = String(e, "address_bn");
        if (lat is not (> 20.3 and < 26.8) || lng is not (> 87.9 and < 92.8) || (address ?? bangla) == null) return null;
        return new CommutePlaceDto
        {
            Name = Text.Clip(bangla ?? address, 250),
            Address = Text.Clip(address ?? bangla, 250),
            Area = String(e, "area"),
            District = String(e, "district") ?? String(e, "city"),
            Latitude = lat.Value,
            Longitude = lng.Value,
            Source = "barikoi"
        };
    }

    private async Task<JsonDocument?> GetAsync(string cacheKey, string path, CancellationToken ct)
    {
        var kind = path.Split('/')[0];
        if (Key() is not { } key || (_pausedUntil.TryGetValue(kind, out var until) && DateTime.UtcNow < until)) return null;
        if (_cache.TryGetValue(cacheKey, out string? known)) return JsonDocument.Parse(known!);
        try
        {
            using var response = await _http.GetAsync($"https://barikoi.xyz/v2/api/search/{path}&api_key={Uri.EscapeDataString(key)}", ct);
            if (!response.IsSuccessStatusCode)
            {
                // Wrong key or quota used up: asking again for every visitor would only slow the site down.
                if ((int)response.StatusCode is 401 or 402 or 403 or 429) _pausedUntil[kind] = DateTime.UtcNow + PauseAfterRefusal;
                return null;
            }
            var body = await response.Content.ReadAsStringAsync(ct);
            var doc = JsonDocument.Parse(body);
            if (doc.RootElement.ValueKind != JsonValueKind.Object) { doc.Dispose(); return null; }
            _cache.Set(cacheKey, body, new MemoryCacheEntryOptions { Size = 1, AbsoluteExpirationRelativeToNow = TimeSpan.FromDays(1) });
            return doc;
        }
        catch (Exception ex) when (!ct.IsCancellationRequested && ex is HttpRequestException or JsonException or OperationCanceledException)
        {
            // Not logged on purpose: the address in the message would contain the key.
            return null;
        }
    }

    private static string? String(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(v.GetString()) ? v.GetString()!.Trim() : null;

    private static double? Number(JsonElement e, string name) =>
        !e.TryGetProperty(name, out var v) ? null
        : v.ValueKind == JsonValueKind.Number ? v.GetDouble()
        : v.ValueKind == JsonValueKind.String && double.TryParse(v.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var n) ? n : null;
}
