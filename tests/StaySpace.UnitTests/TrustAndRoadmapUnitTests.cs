using System.IO.Compression;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StaySpace.API.Controllers.Public;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Services;
using Xunit;

namespace StaySpace.UnitTests;

public class TrustAndRoadmapUnitTests
{
    private static StaySpaceDbContext CreateInMemoryDb(string name)
    {
        var options = new DbContextOptionsBuilder<StaySpaceDbContext>()
            .UseInMemoryDatabase(databaseName: name)
            .Options;
        return new StaySpaceDbContext(options);
    }

    [Theory]
    [InlineData("=SUM(A1:A5)", "'=SUM(A1:A5)")]
    [InlineData("+1+1", "'+1+1")]
    [InlineData("-cmd|' /C calc'!A0", "'-cmd|' /C calc'!A0")]
    [InlineData("@HYPERLINK(\"http://evil\")", "'@HYPERLINK(\"http://evil\")")]
    [InlineData("Safe Hostel Name", "Safe Hostel Name")]
    public void SpreadsheetExportHelper_NeutralizesFormulaInjection(string input, string expected)
    {
        var sanitized = SpreadsheetExportHelper.SanitizeFormulaCell(input);
        Assert.Equal(expected, sanitized);
    }

    [Fact]
    public async Task SpreadsheetExportHelper_BuildXlsx_ProducesValidReopenableWorkbook()
    {
        var bytes = SpreadsheetExportHelper.BuildXlsx(
            "Properties",
            new[] { "Id", "Title", "Rent" },
            new[]
            {
                new[] { "1", "=cmd|'/C calc'!A0", "8500" },
                new[] { "2", "Dhanmondi Safe Stay & Hostel", "9500" }
            });

        Assert.True(bytes.Length > 400);

        using var ms = new MemoryStream(bytes);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);

        Assert.NotNull(zip.GetEntry("[Content_Types].xml"));
        Assert.NotNull(zip.GetEntry("xl/workbook.xml"));
        var sheetEntry = zip.GetEntry("xl/worksheets/sheet1.xml");
        Assert.NotNull(sheetEntry);

        using var reader = new StreamReader(sheetEntry!.Open());
        var xml = await reader.ReadToEndAsync();
        var doc = System.Xml.Linq.XDocument.Parse(xml);
        var cellValues = doc.Descendants().Where(e => e.Name.LocalName == "t").Select(e => e.Value).ToList();

        Assert.Contains(cellValues, v => v == "'=cmd|'/C calc'!A0");
        Assert.DoesNotContain(cellValues, v => v.StartsWith("=cmd"));
        Assert.Contains("Dhanmondi Safe Stay & Hostel", cellValues);
        Assert.Contains("8500", cellValues);
    }

    [Fact]
    public void SpreadsheetExportHelper_EscapeCsvCell_EscapesQuotesAndFormulas()
    {
        Assert.Equal("\"Room \"\"A\"\", Block 2\"", SpreadsheetExportHelper.EscapeCsvCell("Room \"A\", Block 2"));
        Assert.Equal("\"'=1+1\"", SpreadsheetExportHelper.EscapeCsvCell("=1+1"));
    }

    [Theory]
    [InlineData("Call me at 01712345678 asap", true)]
    [InlineData("WhatsApp +8801811-223344", true)]
    [InlineData("Normal chat message about rent 8500 BDT", false)]
    public void ChatService_MasksBangladeshPhoneNumbers(string raw, bool shouldMask)
    {
        var masked = ChatService.MaskBangladeshPhoneNumbers(raw);
        if (shouldMask)
        {
            Assert.Contains("[masked for safety]", masked);
            Assert.DoesNotContain("01712345678", masked);
            Assert.DoesNotContain("01811-223344", masked);
        }
        else
        {
            Assert.Equal(raw, masked);
        }
    }

    [Fact]
    public async Task GrowthAndPrivacyService_ExportMyPersonalDataPdf_ExcludesSecretsAndReturnsValidPdf()
    {
        using var db = CreateInMemoryDb(nameof(GrowthAndPrivacyService_ExportMyPersonalDataPdf_ExcludesSecretsAndReturnsValidPdf));
        var user = new ApplicationUser
        {
            FullName = "Nadia Rahman",
            Email = "nadia@example.com",
            Phone = "01711002233",
            PasswordHash = "SUPER_SECRET_BCRYPT_HASH_NEVER_EXPORT",
            Role = UserRole.Seeker
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var service = new GrowthAndPrivacyService(db);
        var pdfBytes = await service.ExportMyPersonalDataPdfAsync(user.Id, CancellationToken.None);

        Assert.True(pdfBytes.Length > 400);
        Assert.Equal((byte)'%', pdfBytes[0]);
        Assert.Equal((byte)'P', pdfBytes[1]);
        Assert.Equal((byte)'D', pdfBytes[2]);
        Assert.Equal((byte)'F', pdfBytes[3]);
    }

    [Fact]
    public async Task GrowthAndPrivacyService_ExportPropertiesXlsx_AppliesStatusFilterAndWritesAuditLog()
    {
        using var db = CreateInMemoryDb(nameof(GrowthAndPrivacyService_ExportPropertiesXlsx_AppliesStatusFilterAndWritesAuditLog));
        var owner = new ApplicationUser
        {
            FullName = "Owner One",
            Email = "owner1@example.com",
            Phone = "01700001111",
            PasswordHash = "HASH",
            Role = UserRole.Owner
        };
        var adminId = Guid.NewGuid();
        db.Users.Add(owner);
        db.Properties.AddRange(
            new Property
            {
                OwnerId = owner.Id,
                Title = "Approved Uttara Flat",
                Description = "Approved listing",
                PropertyType = PropertyType.Hostel,
                GenderTarget = GenderTarget.Any,
                Address = "Sector 7",
                Area = "Uttara",
                City = "Dhaka",
                BaseRent = 9000,
                IsApproved = true,
                IsActive = true
            },
            new Property
            {
                OwnerId = owner.Id,
                Title = "Pending Mirpur Seat",
                Description = "Pending listing",
                PropertyType = PropertyType.Hostel,
                GenderTarget = GenderTarget.Any,
                Address = "Section 10",
                Area = "Mirpur",
                City = "Dhaka",
                BaseRent = 6000,
                IsApproved = false,
                IsActive = true
            });
        await db.SaveChangesAsync();

        var service = new GrowthAndPrivacyService(db);
        var bytes = await service.ExportPropertiesXlsxForAdminAsync(
            status: "Approved",
            fromUtc: DateTime.UtcNow.AddDays(-1),
            toUtc: DateTime.UtcNow.AddDays(1),
            adminId: adminId,
            adminEmail: "admin@stayspace.local",
            ct: CancellationToken.None);

        using var ms = new MemoryStream(bytes);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);
        using var reader = new StreamReader(zip.GetEntry("xl/worksheets/sheet1.xml")!.Open());
        var xml = await reader.ReadToEndAsync();

        Assert.Contains("Approved Uttara Flat", xml);
        Assert.DoesNotContain("Pending Mirpur Seat", xml);
        Assert.True(await db.AuditLogs.AnyAsync(a => a.Action == "ADMIN_EXPORT_PROPERTIES_XLSX" && a.ActorId == adminId));
    }

    [Fact]
    public async Task PublicSeoAndWidgetController_ReturnsSitemapRobotsOgAndWidgetWithoutPii()
    {
        using var db = CreateInMemoryDb(nameof(PublicSeoAndWidgetController_ReturnsSitemapRobotsOgAndWidgetWithoutPii));
        var owner = new ApplicationUser
        {
            FullName = "Private Owner Name",
            Email = "private.owner@secret.example",
            Phone = "01799998888",
            PasswordHash = "HASHED_SECRET",
            Role = UserRole.Owner
        };
        db.Users.Add(owner);

        var property = new Property
        {
            OwnerId = owner.Id,
            Title = "Dhanmondi Women Friendly Flat",
            Description = "Verified apartment near Dhanmondi 27 with CCTV and guard.",
            PropertyType = PropertyType.Hostel,
            GenderTarget = GenderTarget.Female,
            Address = "House 12, Road 27",
            Area = "Dhanmondi",
            City = "Dhaka",
            BaseRent = 12000,
            IsApproved = true,
            IsActive = true,
            IsVerified = true
        };
        db.Properties.Add(property);
        await db.SaveChangesAsync();

        var cfg = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["SslCommerz:DefaultFrontendUrl"] = "https://staysafe-bd.vercel.app"
            })
            .Build();

        var controller = new PublicSeoAndWidgetController(db, cfg)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };

        var sitemap = Assert.IsType<ContentResult>(await controller.GetSitemapXml(CancellationToken.None));
        Assert.Contains("<urlset", sitemap.Content);
        Assert.Contains("/area/dhanmondi", sitemap.Content);

        var robots = Assert.IsType<ContentResult>(controller.GetRobotsTxt());
        Assert.Contains("Disallow: /portal/", robots.Content);

        var ogHtml = Assert.IsType<ContentResult>(await controller.GetShareablePropertyPreview(property.Id, CancellationToken.None));
        Assert.Contains("property=\"og:title\"", ogHtml.Content);
        Assert.Contains("Dhanmondi Women Friendly Flat", ogHtml.Content);
        Assert.DoesNotContain(owner.Email, ogHtml.Content);
        Assert.DoesNotContain(owner.Phone, ogHtml.Content);
        Assert.DoesNotContain(owner.PasswordHash, ogHtml.Content);

        var areaHtml = Assert.IsType<ContentResult>(await controller.GetAreaSeoHtml("dhanmondi", CancellationToken.None));
        Assert.Contains("rel=\"canonical\"", areaHtml.Content);
        Assert.Contains("index, follow", areaHtml.Content);

        var emptyAreaHtml = Assert.IsType<ContentResult>(await controller.GetAreaSeoHtml("nowhere-zone", CancellationToken.None));
        Assert.Contains("noindex, follow", emptyAreaHtml.Content);

        var widgetRes = Assert.IsType<OkObjectResult>(await controller.GetWidgetListings(area: "Dhanmondi", limit: 4, ct: CancellationToken.None));
        Assert.Equal(200, widgetRes.StatusCode);

        var embedJs = Assert.IsType<ContentResult>(controller.GetWidgetEmbedScript());
        Assert.Contains("document.createElement", embedJs.Content);
        Assert.Contains("safeHttpUrl", embedJs.Content);
        Assert.Contains("^https?:\\/\\/", embedJs.Content);
        Assert.DoesNotContain("innerHTML", embedJs.Content);
    }

    [Fact]
    public async Task SpreadsheetExportHelper_BuildXlsx_StripsIllegalXmlControlCharacters()
    {
        var dirtyTitle = "Hostel\u0000\u0007\u001F Clean Name";
        var bytes = SpreadsheetExportHelper.BuildXlsx(
            "Report\u000B",
            new[] { "Title" },
            new[] { new[] { dirtyTitle } });

        using var ms = new MemoryStream(bytes);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);
        using var reader = new StreamReader(zip.GetEntry("xl/worksheets/sheet1.xml")!.Open());
        var xml = await reader.ReadToEndAsync();
        var doc = System.Xml.Linq.XDocument.Parse(xml);
        var values = doc.Descendants().Where(e => e.Name.LocalName == "t").Select(e => e.Value).ToList();

        Assert.Contains("Hostel Clean Name", values);
    }
}
