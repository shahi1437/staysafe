using System.Net;
using Microsoft.Extensions.Configuration;
using SkiaSharp;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class CommuteAndPhotoTests : IDisposable
{
    private readonly TestDatabase _t = new();
    private readonly string _root = Directory.CreateTempSubdirectory("photos").FullName;
    public void Dispose()
    {
        _t.Dispose();
        Directory.Delete(_root, recursive: true);
    }

    private sealed class FakeServer(Func<string?> reply) : HttpMessageHandler
    {
        public int Calls { get; private set; }
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Calls++;
            var body = reply();
            return Task.FromResult(body == null
                ? new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)
                : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body) });
        }
    }

    private CommuteService Service(FakeServer server) =>
        new(_t.Db, new ConfigurationBuilder().Build(), null, new HttpClient(server));

    [Fact]
    public async Task Road_times_are_cached_and_straight_line_is_used_when_the_service_is_down()
    {
        var listing = _t.AddListing(_t.AddUser("Owner", UserRole.Owner), 10000);
        var request = new CommuteRequestDto { Latitude = 23.73, Longitude = 90.39, PropertyIds = { listing.Id } };

        var down = Assert.Single(await Service(new FakeServer(() => null)).EstimateAsync(request));
        Assert.True(down.IsApproximate);

        var up = new FakeServer(() => """{"durations":[[1500]],"distances":[[12340]]}""");
        var first = Assert.Single(await Service(up).EstimateAsync(request));
        Assert.Equal((12.3, 25, false), (first.DistanceKm, first.Minutes, first.IsApproximate));
        await Service(up).EstimateAsync(request);
        Assert.Equal(1, up.Calls);
    }

    [Fact]
    public async Task Destination_must_be_in_Bangladesh() =>
        await Assert.ThrowsAsync<ValidationException>(() =>
            Service(new FakeServer(() => null)).EstimateAsync(new() { Latitude = 51, Longitude = 0 }));

    private string SavePhoto(string name, int width, int seed, SKEncodedImageFormat format, int quality)
    {
        var folder = Path.Combine(_root, "uploads", "properties");
        Directory.CreateDirectory(folder);
        using var bitmap = new SKBitmap(width, width * 3 / 4);
        using var canvas = new SKCanvas(bitmap);
        var random = new Random(seed);
        for (var y = 0; y < 6; y++)
            for (var x = 0; x < 8; x++)
            {
                using var paint = new SKPaint { Color = new SKColor((byte)random.Next(256), (byte)random.Next(256), (byte)random.Next(256)) };
                canvas.DrawRect(x * width / 8f, y * width / 8f, width / 8f + 1, width / 8f + 1, paint);
            }
        using var data = bitmap.Encode(format, quality);
        var path = Path.Combine(folder, name);
        File.WriteAllBytes(path, data.ToArray());
        return path;
    }

    [Fact]
    public void A_smaller_resaved_copy_matches_and_a_different_photo_does_not()
    {
        var original = ListingImageTool.ComputeHash(SavePhoto("a.jpg", 1200, 1, SKEncodedImageFormat.Jpeg, 90));
        var copy = ListingImageTool.ComputeHash(SavePhoto("b.webp", 500, 1, SKEncodedImageFormat.Webp, 60));
        var different = ListingImageTool.ComputeHash(SavePhoto("c.jpg", 1200, 2, SKEncodedImageFormat.Jpeg, 90));
        Assert.InRange(ListingImageTool.Distance(original!.Value, copy!.Value), 0, 4);
        Assert.True(ListingImageTool.Distance(original.Value, different!.Value) > 12);
    }

    [Fact]
    public void Small_copies_are_made_only_for_listing_photos()
    {
        var path = SavePhoto("d.jpg", 1200, 3, SKEncodedImageFormat.Jpeg, 95);
        var small = ListingImageTool.GetThumbnail(_root, "/uploads/properties/d.jpg", 320);
        Assert.True(new FileInfo(small!).Length < new FileInfo(path).Length / 2);

        Directory.CreateDirectory(Path.Combine(_root, "uploads", "kyc"));
        File.Copy(path, Path.Combine(_root, "uploads", "kyc", "nid.jpg"));
        Assert.Null(ListingImageTool.GetThumbnail(_root, "/uploads/kyc/nid.jpg", 320));
        Assert.Null(ListingImageTool.GetThumbnail(_root, "/uploads/properties/../kyc/nid.jpg", 320));
        Assert.Null(ListingImageTool.GetThumbnail(_root, "/uploads/properties/d.jpg", 5000));
        File.WriteAllText(Path.Combine(_root, "uploads", "properties", "broken.jpg"), "not a photo");
        Assert.Null(ListingImageTool.GetThumbnail(_root, "/uploads/properties/broken.jpg", 320));
    }
}
