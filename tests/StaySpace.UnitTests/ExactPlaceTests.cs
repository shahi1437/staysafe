using System.Net;
using Microsoft.Extensions.Configuration;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class ExactPlaceTests : IDisposable
{
    private readonly TestDatabase _t = new();
    private readonly string _folder = Directory.CreateTempSubdirectory("key").FullName;
    public void Dispose()
    {
        _t.Dispose();
        Directory.Delete(_folder, recursive: true);
    }

    private sealed class Server(Func<string, (HttpStatusCode, string)> reply) : HttpMessageHandler
    {
        public List<string> Asked { get; } = new();
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var url = request.RequestUri!.AbsoluteUri;
            Asked.Add(url);
            var (status, body) = reply(url);
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body) });
        }
    }

    private const string Barikoi = """{"places":[{"id":null,"longitude":"90.3195","latitude":"23.8726","address":"Dattapara, Savar","address_bn":"দত্তপাড়া, সাভার","area":"Savar","district":"Dhaka","uCode":"X"},{"longitude":"0","latitude":"0","address":"nowhere"}],"status":200}""";
    private const string Osm = """[{"display_name":"OSM place","lat":"23.8","lon":"90.3"}]""";
    private static IConfiguration Config(string? key) =>
        new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Maps:BarikoiKey"] = key }).Build();

    [Fact]
    public async Task With_a_key_the_local_service_answers_and_is_asked_once()
    {
        var server = new Server(_ => (HttpStatusCode.OK, Barikoi));
        var service = new CommuteService(_t.Db, Config("secret"), null, new HttpClient(server));
        var place = Assert.Single(await service.FindPlaceAsync("Dattapara"));
        Assert.Equal(("দত্তপাড়া, সাভার", "Savar", "Dhaka", 23.8726, "barikoi"), (place.Name, place.Area, place.District, place.Latitude, place.Source));
        await service.FindPlaceAsync("dattapara");
        Assert.Contains("api_key=secret", Assert.Single(server.Asked));
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests, "{}", 1)]
    [InlineData(HttpStatusCode.Unauthorized, "{}", 1)]
    [InlineData(HttpStatusCode.OK, """{"message":"Address not found","status":200}""", 2)]
    [InlineData(HttpStatusCode.BadGateway, "<html>", 2)]
    public async Task When_it_cannot_answer_the_free_map_does(HttpStatusCode status, string body, int timesAsked)
    {
        var server = new Server(url => url.Contains("barikoi") ? (status, body) : (HttpStatusCode.OK, Osm));
        var service = new CommuteService(_t.Db, Config("secret"), null, new HttpClient(server));
        Assert.Equal("osm", Assert.Single(await service.FindPlaceAsync("Khagan")).Source);
        Assert.Equal("osm", Assert.Single(await service.FindPlaceAsync("Birulia")).Source);
        Assert.Equal(timesAsked, server.Asked.Count(u => u.Contains("barikoi")));
    }

    [Fact]
    public async Task Without_a_key_nothing_goes_to_the_local_service()
    {
        var server = new Server(_ => (HttpStatusCode.OK, Osm));
        await new CommuteService(_t.Db, Config(null), null, new HttpClient(server)).FindPlaceAsync("Khagan");
        Assert.DoesNotContain(server.Asked, u => u.Contains("barikoi"));
    }

    [Fact]
    public async Task The_key_may_stand_in_its_own_file()
    {
        var server = new Server(_ => (HttpStatusCode.OK, Barikoi));
        var client = new BarikoiClient(Config(null), new HttpClient(server), _folder);
        Assert.Null(await client.FindAsync("a", default));
        File.WriteAllText(Path.Combine(_folder, BarikoiClient.KeyFile), "\uFEFF  \"from-file\" \r\n");
        Assert.NotNull(await client.FindAsync("a", default));
        Assert.EndsWith("api_key=from-file", Assert.Single(server.Asked));
    }

    [Fact]
    public async Task A_key_saved_in_the_panel_works_at_once_and_is_not_readable_in_the_database()
    {
        var server = new Server(url => !url.Contains("barikoi") ? (HttpStatusCode.OK, Osm) : url.Contains("good-key") ? (HttpStatusCode.OK, Barikoi) : (HttpStatusCode.Unauthorized, "{}"));
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Key"] = "server secret" }).Build();
        var service = new CommuteService(_t.Db, config, null, new HttpClient(server));
        Assert.Equal("none", await service.MapKeyStatusAsync());
        Assert.Equal("invalid", await service.SaveMapKeyAsync("bad"));
        Assert.Empty(_t.Db.GeoCacheEntries);
        Assert.Equal("ok", await service.SaveMapKeyAsync("  good-key \n"));
        Assert.Equal("barikoi", Assert.Single(await service.FindPlaceAsync("Dattapara")).Source);
        Assert.DoesNotContain("good-key", Assert.Single(_t.Db.GeoCacheEntries).Value);

        // After a restart it is read from the database; with another server secret it counts as missing.
        Assert.Equal("ok", await new CommuteService(_t.Db, config, null, new HttpClient(server)).MapKeyStatusAsync());
        Assert.Equal("none", await new CommuteService(_t.Db, Config(null), null, new HttpClient(server)).MapKeyStatusAsync());
        Assert.Equal("none", await service.SaveMapKeyAsync(""));
        Assert.Empty(_t.Db.GeoCacheEntries);
    }

    [Fact]
    public async Task A_plan_without_Bangla_names_still_works()
    {
        var server = new Server(url => url.Contains("bangla") ? (HttpStatusCode.PaymentRequired, "{}") : (HttpStatusCode.OK, Barikoi));
        var service = new CommuteService(_t.Db, Config("k"), null, new HttpClient(server));
        Assert.Equal("ok", await service.MapKeyStatusAsync());
        Assert.Equal("barikoi", Assert.Single(await service.FindPlaceAsync("Dattapara")).Source);
    }

    [Fact]
    public async Task A_point_gets_its_area_name_from_either_service()
    {
        var local = new Server(_ => (HttpStatusCode.OK, """{"place":{"address":"Khagan Bazar, Savar","area":"Khagan","district":"Dhaka"},"status":200}"""));
        var exact = await new CommuteService(_t.Db, Config("k"), null, new HttpClient(local)).PlaceAtAsync(23.875, 90.3104);
        Assert.Equal(("Khagan", "Dhaka", 23.875), (exact!.Area, exact.District, exact.Latitude));

        var free = new Server(_ => (HttpStatusCode.OK, """{"display_name":"Khagan, Savar","address":{"village":"Khagan","state_district":"Dhaka District"}}"""));
        var service = new CommuteService(_t.Db, Config(null), null, new HttpClient(free));
        var place = await service.PlaceAtAsync(23.875, 90.3104);
        Assert.Equal(("Khagan", "Dhaka", "osm"), (place!.Area, place.District, place.Source));
        await service.PlaceAtAsync(23.8751, 90.3103);
        Assert.Single(free.Asked);
    }

    [Theory]
    [InlineData("Dhaka", "Ashulia")]
    [InlineData("Dhaka", "An unknown lane")]
    [InlineData("Khulna", "Sonadanga")]
    public void A_listing_without_its_own_pin_is_recognised(string city, string area)
    {
        var at = PropertyService.ResolveCoordinates(city, area);
        Assert.True(PropertyService.IsApproximate(at.Lat, at.Lng));
        Assert.False(PropertyService.IsApproximate(at.Lat + 0.0003, at.Lng));
        Assert.True(PropertyService.IsApproximate(null, null));
    }
}
