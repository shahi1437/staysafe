using System.Globalization;
using System.Net;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers;

/// <summary>Pages read by machines: link previews, the sitemap and small photos.</summary>
[ApiController]
[ApiExplorerSettings(IgnoreApi = true)]
[Route("api/v1/public")]
public class PublicSiteController : ControllerBase
{
    private readonly StaySpaceDbContext _context;
    private readonly IRentInsightService _insights;
    private readonly IWebHostEnvironment _env;
    private readonly string _site;

    public PublicSiteController(StaySpaceDbContext context, IRentInsightService insights, IWebHostEnvironment env, IConfiguration config)
    {
        _context = context;
        _insights = insights;
        _env = env;
        _site = (config["SslCommerz:DefaultFrontendUrl"] ?? "https://staysafe-bd.vercel.app").TrimEnd('/');
    }

    /// <summary>WhatsApp and Facebook do not run JavaScript, so shared links open this page first.</summary>
    [HttpGet("share/{id:guid}")]
    public async Task<IActionResult> Share(Guid id, CancellationToken ct)
    {
        var listing = await _context.Properties.AsNoTracking()
            .Where(p => p.Id == id && p.IsApproved && p.IsActive && !p.IsDeleted)
            .Select(p => new { p.Title, p.Area, p.City, p.BaseRent, p.Description, p.CoverImageUrl })
            .FirstOrDefaultAsync(ct);

        var target = listing == null ? $"{_site}/search" : $"{_site}/property/{id}";
        var title = listing == null ? "StaySpace" : $"{listing.Title} - ৳{listing.BaseRent.ToString("N0", CultureInfo.InvariantCulture)}/মাস";
        var about = listing == null ? "Verified rentals in Bangladesh" : $"{listing.Area}, {listing.City}. {listing.Description}";
        if (about.Length > 180) about = about[..180];
        var image = listing?.CoverImageUrl switch
        {
            null or "" => $"{_site}/pwa-512x512.png",
            var url when url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) => url,
            var url => $"{_site}/{url.TrimStart('/')}"
        };

        static string E(string value) => WebUtility.HtmlEncode(value);
        var html = $"""
            <!doctype html>
            <html lang="bn"><head><meta charset="utf-8">
            <title>{E(title)}</title>
            <meta name="description" content="{E(about)}">
            <meta property="og:type" content="website">
            <meta property="og:site_name" content="StaySpace">
            <meta property="og:title" content="{E(title)}">
            <meta property="og:description" content="{E(about)}">
            <meta property="og:image" content="{E(image)}">
            <meta property="og:url" content="{E(target)}">
            <meta name="twitter:card" content="summary_large_image">
            <link rel="canonical" href="{E(target)}">
            <meta http-equiv="refresh" content="0;url={E(target)}">
            </head><body><p><a href="{E(target)}">{E(title)}</a></p></body></html>
            """;
        return Content(html, "text/html; charset=utf-8");
    }

    [HttpGet("sitemap.xml")]
    public async Task<IActionResult> Sitemap(CancellationToken ct)
    {
        var areas = await _insights.GetAreasAsync(ct);
        var listings = await _context.Properties.AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted)
            .OrderByDescending(p => p.CreatedAt)
            .Take(5000)
            .Select(p => new { p.Id, Changed = p.UpdatedAt ?? p.CreatedAt })
            .ToListAsync(ct);

        var xml = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
        void Add(string path, DateTime? changed = null) => xml
            .Append("<url><loc>").Append(WebUtility.HtmlEncode(_site + path)).Append("</loc>")
            .Append(changed is { } date ? $"<lastmod>{date:yyyy-MM-dd}</lastmod>" : string.Empty)
            .Append("</url>\n");

        foreach (var path in new[] { "/", "/search", "/rent-index", "/areas", "/roommates", "/neighborhood", "/tenant-rights", "/budget", "/pricing", "/mess", "/wanted", "/coming-soon", "/fit", "/check-message", "/moving", "/together", "/seat-swap", "/near/diu", "/near/du", "/near/buet", "/near/nsu", "/near/ju", "/privacy", "/terms" }) Add(path);
        foreach (var area in areas) Add($"/area/{Uri.EscapeDataString(area.Area)}");
        foreach (var listing in listings) Add($"/property/{listing.Id}", listing.Changed);
        xml.Append("</urlset>");

        Response.Headers.CacheControl = "public, max-age=3600";
        return Content(xml.ToString(), "application/xml; charset=utf-8");
    }

    [HttpGet("photo")]
    [EnableRateLimiting("photos")]
    public IActionResult Photo([FromQuery] string? src, [FromQuery] int w = 480)
    {
        var root = string.IsNullOrWhiteSpace(_env.WebRootPath) ? Path.Combine(_env.ContentRootPath, "wwwroot") : _env.WebRootPath;
        var thumbnail = ListingImageTool.GetThumbnail(root, src, w);
        if (thumbnail != null)
        {
            Response.Headers.CacheControl = "public, max-age=604800";
            return PhysicalFile(thumbnail, "image/webp");
        }
        // The original still works when a small copy could not be made.
        return ListingImageTool.ResolveLocalPath(root, src) != null ? Redirect(src!) : NotFound();
    }
}
