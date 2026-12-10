using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Models;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Public;

/// <summary>
/// Public SEO (Sitemap, Robots, Server-Rendered Area Pages), Open Graph Shareable Listing Previews,
/// and Rate-Limited Embeddable Listing Widget (strictly sanitized public data — zero PII).
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("api/v1/public")]
public class PublicSeoAndWidgetController : ControllerBase
{
    private readonly StaySpaceDbContext _context;
    private readonly IConfiguration _config;

    public PublicSeoAndWidgetController(StaySpaceDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    private string FrontendBaseUrl => (_config["SslCommerz:DefaultFrontendUrl"] ?? "https://staysafe-bd.vercel.app").TrimEnd('/');

    // =========================================================================
    // B1. SITEMAP.XML, ROBOTS.TXT & AREA-BASED SEO LANDING DATA / HTML
    // =========================================================================

    [HttpGet("seo/robots.txt")]
    [Produces("text/plain")]
    public IActionResult GetRobotsTxt()
    {
        var sb = new StringBuilder();
        sb.AppendLine("User-agent: *");
        sb.AppendLine("Allow: /");
        sb.AppendLine("Disallow: /portal/");
        sb.AppendLine("Disallow: /admin/");
        sb.AppendLine("Disallow: /safety/share/");
        sb.AppendLine("Disallow: /agreements/verify/");
        sb.AppendLine($"Sitemap: {FrontendBaseUrl}/api/v1/public/seo/sitemap.xml");
        return Content(sb.ToString(), "text/plain", Encoding.UTF8);
    }

    [HttpGet("seo/sitemap.xml")]
    [Produces("application/xml")]
    public async Task<IActionResult> GetSitemapXml(CancellationToken ct)
    {
        var props = await _context.Properties
            .AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted)
            .Select(p => new { p.Id, p.Area, Updated = p.UpdatedAt ?? p.CreatedAt })
            .ToListAsync(ct);

        var areas = props
            .Select(p => Slugify(p.Area))
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Distinct()
            .OrderBy(s => s)
            .ToList();

        var sb = new StringBuilder();
        sb.AppendLine("""<?xml version="1.0" encoding="UTF-8"?>""");
        sb.AppendLine("""<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">""");
        AppendSitemapUrl(sb, $"{FrontendBaseUrl}/", DateTime.UtcNow, "daily", "1.0");
        AppendSitemapUrl(sb, $"{FrontendBaseUrl}/search", DateTime.UtcNow, "daily", "0.9");
        AppendSitemapUrl(sb, $"{FrontendBaseUrl}/insights", DateTime.UtcNow, "weekly", "0.8");
        AppendSitemapUrl(sb, $"{FrontendBaseUrl}/tenant-rights", DateTime.UtcNow, "monthly", "0.7");

        foreach (var areaSlug in areas)
            AppendSitemapUrl(sb, $"{FrontendBaseUrl}/area/{areaSlug}", DateTime.UtcNow, "daily", "0.85");

        foreach (var p in props)
            AppendSitemapUrl(sb, $"{FrontendBaseUrl}/property/{p.Id}", p.Updated, "weekly", "0.8");

        sb.AppendLine("</urlset>");
        Response.Headers.CacheControl = "public, max-age=1800";
        return Content(sb.ToString(), "application/xml", Encoding.UTF8);
    }

    [HttpGet("seo/area/{areaSlug}")]
    [Produces("application/json")]
    public async Task<IActionResult> GetAreaSeoData([FromRoute] string areaSlug, CancellationToken ct)
    {
        var normalized = (areaSlug ?? string.Empty).Replace("-", " ").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalized))
            return BadRequest(ApiResponse<object>.Failure("Area slug is required."));

        var matched = await _context.Properties
            .AsNoTracking()
            .Include(p => p.Rooms).ThenInclude(r => r.Seats)
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted &&
                        (p.Area.ToLower().Contains(normalized) || p.City.ToLower().Contains(normalized)))
            .OrderByDescending(p => p.CreatedAt)
            .Take(24)
            .ToListAsync(ct);

        var areaDisplay = matched.FirstOrDefault()?.Area ?? ToTitleCase(normalized);
        var cityDisplay = matched.FirstOrDefault()?.City ?? "Bangladesh";
        var rents = matched.Select(p => p.BaseRent).OrderBy(r => r).ToList();
        decimal? medianRent = rents.Count > 0 ? rents[rents.Count / 2] : null;
        var canonical = $"{FrontendBaseUrl}/area/{Slugify(areaSlug)}";

        var listings = matched.Select(p => new
        {
            id = p.Id,
            title = p.Title,
            area = p.Area,
            city = p.City,
            propertyType = p.PropertyType.ToString(),
            genderTarget = p.GenderTarget.ToString(),
            baseRent = p.BaseRent,
            roomCount = Math.Max(p.RoomCount, p.Rooms.Count),
            availableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            coverImageUrl = p.CoverImageUrl,
            isVerified = p.IsVerified
        }).ToList();

        return Ok(ApiResponse<object>.Success(new
        {
            areaSlug = Slugify(areaSlug),
            areaName = areaDisplay,
            cityName = cityDisplay,
            canonicalUrl = canonical,
            seoTitle = $"Verified Flats, Rooms & Hostels in {areaDisplay}, {cityDisplay} | StaySpace BD",
            seoDescription = listings.Count > 0
                ? $"Explore {listings.Count} verified residential rentals in {areaDisplay}, {cityDisplay} starting from BDT {rents.First():N0}/mo (median BDT {medianRent:N0}/mo) on StaySpace BD."
                : $"Browse broker-free residential flats, seats, and hostels in {areaDisplay}, {cityDisplay} on StaySpace BD.",
            listingCount = listings.Count,
            medianRentBdt = medianRent,
            minRentBdt = rents.Count > 0 ? rents.First() : (decimal?)null,
            maxRentBdt = rents.Count > 0 ? rents.Last() : (decimal?)null,
            isThinContent = listings.Count == 0,
            listings
        }));
    }

    /// <summary>
    /// Crawlable server-rendered HTML landing page with JSON-LD structured data for search engines.
    /// </summary>
    [HttpGet("seo/area/{areaSlug}/html")]
    [Produces("text/html")]
    public async Task<IActionResult> GetAreaSeoHtml([FromRoute] string areaSlug, CancellationToken ct)
    {
        var normalized = (areaSlug ?? string.Empty).Replace("-", " ").Trim().ToLowerInvariant();
        var matched = await _context.Properties
            .AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted &&
                        (p.Area.ToLower().Contains(normalized) || p.City.ToLower().Contains(normalized)))
            .OrderByDescending(p => p.CreatedAt)
            .Take(20)
            .ToListAsync(ct);

        var areaName = WebUtility.HtmlEncode(matched.FirstOrDefault()?.Area ?? ToTitleCase(normalized));
        var cityName = WebUtility.HtmlEncode(matched.FirstOrDefault()?.City ?? "Bangladesh");
        var canonical = $"{FrontendBaseUrl}/area/{Slugify(areaSlug)}";
        var title = $"Rentals in {areaName}, {cityName} | StaySpace BD";
        var desc = matched.Count > 0
            ? $"Compare {matched.Count} verified homes, rooms, and hostels in {areaName}, {cityName} on StaySpace BD."
            : $"Find verified broker-free residential rentals in {areaName}, {cityName} on StaySpace BD.";
        var robotsMeta = matched.Count == 0 ? "noindex, follow" : "index, follow";

        var itemsHtml = new StringBuilder();
        foreach (var p in matched)
        {
            itemsHtml.AppendLine($"<li><a href=\"{FrontendBaseUrl}/property/{p.Id}\">{WebUtility.HtmlEncode(p.Title)}</a> — BDT {p.BaseRent:N0}/mo ({WebUtility.HtmlEncode(p.Area)})</li>");
        }

        var html = $"""
        <!doctype html>
        <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{title}</title>
          <meta name="description" content="{WebUtility.HtmlEncode(desc)}" />
          <meta name="robots" content="{robotsMeta}" />
          <link rel="canonical" href="{canonical}" />
          <meta property="og:type" content="website" />
          <meta property="og:title" content="{title}" />
          <meta property="og:description" content="{WebUtility.HtmlEncode(desc)}" />
          <meta property="og:url" content="{canonical}" />
        </head>
        <body>
          <main>
            <h1>{title}</h1>
            <p>{WebUtility.HtmlEncode(desc)}</p>
            <ul>{itemsHtml}</ul>
            <p><a href="{canonical}">Open interactive map &amp; filters on StaySpace BD</a></p>
          </main>
        </body>
        </html>
        """;
        Response.Headers.CacheControl = "public, max-age=600";
        return Content(html, "text/html", Encoding.UTF8);
    }

    // =========================================================================
    // B2. SERVER-RENDERED OPEN GRAPH / TWITTER SHAREABLE LISTING PREVIEW
    // =========================================================================

    [HttpGet("share/property/{propertyId:guid}")]
    [EnableRateLimiting("PublicWidget")]
    [Produces("text/html")]
    [SwaggerOperation(Summary = "Server-rendered Open Graph & Twitter card preview for WhatsApp/Facebook sharing (zero PII)")]
    public async Task<IActionResult> GetShareablePropertyPreview([FromRoute] Guid propertyId, CancellationToken ct)
    {
        var p = await _context.Properties
            .AsNoTracking()
            .Include(x => x.Rooms)
            .FirstOrDefaultAsync(x => x.Id == propertyId && x.IsApproved && x.IsActive && !x.IsDeleted, ct);

        if (p == null)
            return NotFound("Listing not found or unavailable.");

        var canonical = $"{FrontendBaseUrl}/property/{p.Id}";
        var safeTitle = WebUtility.HtmlEncode($"{p.Title} — BDT {p.BaseRent:N0}/mo | StaySpace BD");
        var rooms = Math.Max(p.RoomCount, p.Rooms.Count);
        var safeDesc = WebUtility.HtmlEncode(
            $"{p.PropertyType} in {p.Area}, {p.City} · {rooms} room(s) · BDT {p.BaseRent:N0}/month. Verified broker-free listing on StaySpace BD.");
        var imageUrl = !string.IsNullOrWhiteSpace(p.CoverImageUrl) && p.CoverImageUrl.StartsWith("http", StringComparison.OrdinalIgnoreCase)
            ? p.CoverImageUrl
            : $"{FrontendBaseUrl}/pwa-512x512.png";
        var safeImage = WebUtility.HtmlEncode(imageUrl);

        // Strictly sanitized public preview — NEVER includes owner phone, email, holding number, or tenant PII
        var html = $"""
        <!doctype html>
        <html lang="en">
        <head>
          <meta charset="utf-8" />
          <title>{safeTitle}</title>
          <meta name="description" content="{safeDesc}" />
          <link rel="canonical" href="{canonical}" />
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content="StaySpace BD" />
          <meta property="og:title" content="{safeTitle}" />
          <meta property="og:description" content="{safeDesc}" />
          <meta property="og:image" content="{safeImage}" />
          <meta property="og:url" content="{canonical}" />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content="{safeTitle}" />
          <meta name="twitter:description" content="{safeDesc}" />
          <meta name="twitter:image" content="{safeImage}" />
          <meta http-equiv="refresh" content="0;url={canonical}" />
        </head>
        <body>
          <p>Redirecting to <a href="{canonical}">{safeTitle}</a>...</p>
        </body>
        </html>
        """;
        Response.Headers.CacheControl = "public, max-age=300";
        return Content(html, "text/html", Encoding.UTF8);
    }

    // =========================================================================
    // B4. EMBEDDABLE LISTING WIDGET (PUBLIC SANITIZED API + JS SNIPPET)
    // =========================================================================

    [HttpGet("widget/listings")]
    [EnableCors("PublicWidgetCors")]
    [EnableRateLimiting("PublicWidget")]
    [Produces("application/json")]
    public async Task<IActionResult> GetWidgetListings(
        [FromQuery] string? area = null,
        [FromQuery] string? city = null,
        [FromQuery] decimal? maxRent = null,
        [FromQuery] int limit = 6,
        CancellationToken ct = default)
    {
        var take = Math.Clamp(limit, 1, 12);
        var query = _context.Properties
            .AsNoTracking()
            .Include(p => p.Rooms).ThenInclude(r => r.Seats)
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted);

        if (!string.IsNullOrWhiteSpace(area))
        {
            var a = area.Trim().ToLowerInvariant();
            query = query.Where(p => p.Area.ToLower().Contains(a));
        }
        if (!string.IsNullOrWhiteSpace(city))
        {
            var c = city.Trim().ToLowerInvariant();
            query = query.Where(p => p.City.ToLower().Contains(c));
        }
        if (maxRent.HasValue && maxRent.Value > 0)
            query = query.Where(p => p.BaseRent <= maxRent.Value);

        var items = await query
            .OrderByDescending(p => p.CreatedAt)
            .Take(take)
            .ToListAsync(ct);

        var sanitized = items.Select(p => new
        {
            id = p.Id,
            title = p.Title,
            area = p.Area,
            city = p.City,
            propertyType = p.PropertyType.ToString(),
            baseRent = p.BaseRent,
            roomCount = Math.Max(p.RoomCount, p.Rooms.Count),
            availableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            coverImageUrl = p.CoverImageUrl,
            isVerified = p.IsVerified,
            listingUrl = $"{FrontendBaseUrl}/property/{p.Id}"
        }).ToList();

        Response.Headers.CacheControl = "public, max-age=120";
        return Ok(ApiResponse<object>.Success(new
        {
            attribution = "Powered by StaySpace BD",
            attributionUrl = FrontendBaseUrl,
            count = sanitized.Count,
            listings = sanitized
        }));
    }

    [HttpGet("widget/embed.js")]
    [EnableCors("PublicWidgetCors")]
    [EnableRateLimiting("PublicWidget")]
    [Produces("application/javascript")]
    public IActionResult GetWidgetEmbedScript()
    {
        var defaultApi = $"{Request.Scheme}://{Request.Host}/api/v1/public/widget/listings";
        var js = $$"""
        (function(){
          function safeHttpUrl(u, fallback){
            if (typeof u === 'string' && /^https?:\/\//i.test(u.trim())) return u.trim();
            return fallback;
          }
          var script = document.currentScript;
          if (!script) return;
          var area = script.getAttribute('data-area') || '';
          var limit = script.getAttribute('data-limit') || '4';
          var theme = script.getAttribute('data-theme') || 'light';
          var defaultApi = {{JsonSerializer.Serialize(defaultApi)}};
          var apiBase = safeHttpUrl(script.getAttribute('data-api-base'), defaultApi);
          var host = document.createElement('div');
          host.className = 'stayspace-embed-widget';
          host.style.cssText = 'font-family:system-ui,-apple-system,sans-serif;border-radius:14px;padding:16px;border:1px solid ' + (theme==='dark'?'#334155':'#e2e8f0') + ';background:' + (theme==='dark'?'#0f172a':'#ffffff') + ';color:' + (theme==='dark'?'#f8fafc':'#0f172a') + ';';
          script.parentNode.insertBefore(host, script.nextSibling);

          var qs = '?limit=' + encodeURIComponent(limit) + (area ? '&area=' + encodeURIComponent(area) : '');
          fetch(apiBase + qs)
            .then(function(r){ return r.json(); })
            .then(function(res){
              var payload = res && res.data ? res.data : res;
              var items = (payload && payload.listings) ? payload.listings : [];
              var grid = document.createElement('div');
              grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;';
              items.forEach(function(item){
                var card = document.createElement('a');
                card.href = safeHttpUrl(item && item.listingUrl, 'https://staysafe-bd.vercel.app');
                card.target = '_blank';
                card.rel = 'noopener noreferrer';
                card.style.cssText = 'display:block;text-decoration:none;color:inherit;border:1px solid #cbd5e1;border-radius:10px;padding:12px;';
                var t = document.createElement('div');
                t.style.cssText = 'font-weight:700;font-size:14px;margin-bottom:4px;';
                t.textContent = item.title;
                var loc = document.createElement('div');
                loc.style.cssText = 'font-size:12px;opacity:0.75;margin-bottom:6px;';
                loc.textContent = item.area + ', ' + item.city + ' · ' + item.roomCount + ' room(s)';
                var price = document.createElement('div');
                price.style.cssText = 'font-weight:800;font-size:14px;color:#0d9488;';
                price.textContent = 'BDT ' + Number(item.baseRent).toLocaleString() + '/mo';
                card.appendChild(t); card.appendChild(loc); card.appendChild(price);
                grid.appendChild(card);
              });
              host.appendChild(grid);
              var footer = document.createElement('div');
              footer.style.cssText = 'margin-top:10px;font-size:11px;text-align:right;opacity:0.75;';
              var link = document.createElement('a');
              link.href = safeHttpUrl(payload && payload.attributionUrl, 'https://staysafe-bd.vercel.app');
              link.target = '_blank'; link.rel = 'noopener noreferrer';
              link.textContent = (payload && payload.attribution) || 'Powered by StaySpace BD';
              footer.appendChild(link);
              host.appendChild(footer);
            })
            .catch(function(){
              host.textContent = 'Unable to load StaySpace listings right now.';
            });
        })();
        """;
        Response.Headers.CacheControl = "public, max-age=300";
        return Content(js, "application/javascript", Encoding.UTF8);
    }

    private static void AppendSitemapUrl(StringBuilder sb, string loc, DateTime lastModUtc, string changeFreq, string priority)
    {
        sb.AppendLine($"  <url><loc>{WebUtility.HtmlEncode(loc)}</loc><lastmod>{lastModUtc:yyyy-MM-dd}</lastmod><changefreq>{changeFreq}</changefreq><priority>{priority}</priority></url>");
    }

    private static string Slugify(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        var chars = text.Trim().ToLowerInvariant().Select(c => char.IsLetterOrDigit(c) ? c : '-').ToArray();
        var s = new string(chars);
        while (s.Contains("--")) s = s.Replace("--", "-");
        return s.Trim('-');
    }

    private static string ToTitleCase(string s)
        => string.Join(" ", s.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Select(w => char.ToUpperInvariant(w[0]) + (w.Length > 1 ? w[1..] : string.Empty)));
}
