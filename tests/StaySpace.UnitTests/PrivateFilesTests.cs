using System.Text.Json;
using System.Text.Json.Serialization.Metadata;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class PrivateFilesTests : IDisposable
{
    private const string Nid = "/uploads/documents/abc123.jpg";
    private readonly PrivateFiles _files = new("a-test-secret-that-is-long-enough-1234");
    private readonly string _root = Directory.CreateTempSubdirectory("stayspace-files-").FullName;
    private readonly TestDatabase _t = new();

    public void Dispose()
    {
        _t.Dispose();
        Directory.Delete(_root, true);
    }

    [Fact]
    public void A_signed_link_opens_only_its_own_file()
    {
        var link = _files.Sign(Nid)!;
        Assert.True(_files.IsValidLink(link));
        Assert.False(_files.IsValidLink(Nid));
        Assert.False(_files.IsValidLink(link.Replace("abc123", "abc124")));
        Assert.False(_files.IsValidLink(link.Replace("exp=1", "exp=2")));
        Assert.False(new PrivateFiles("another-secret-that-is-long-enough-12").IsValidLink(link));
        Assert.Equal(Nid, PrivateFiles.GetPath(link));
        Assert.False(_files.IsValid(Nid, "1000", "x"));
    }

    [Theory]
    [InlineData("/uploads/properties/a.jpg")]
    [InlineData("https://images.unsplash.com/photo-1?w=600")]
    [InlineData(null)]
    public void Other_addresses_are_left_alone(string? url) => Assert.Equal(url, _files.Sign(url));

    [Theory]
    [InlineData("/uploads/properties/a.jpg", true)]
    [InlineData("/uploads/documents/a.jpg", false)]
    [InlineData("/uploads/kyc/a.jpg", false)]
    [InlineData("/uploads//documents/a.jpg", false)]
    [InlineData("//uploads/documents/a.jpg", false)]
    [InlineData("/UPLOADS/Documents/a.jpg", false)]
    [InlineData("/uploads\\documents\\a.jpg", false)]
    [InlineData("/uploads/documents./a.jpg", false)]
    [InlineData("/uploads/DOCUME~1/a.jpg", false)]
    [InlineData("/uploads/properties/../documents/a.jpg", false)]
    public void Identity_documents_are_never_served_as_plain_files(string path, bool expected)
    {
        foreach (var folder in new[] { "properties", "documents", "kyc" })
        {
            Directory.CreateDirectory(Path.Combine(_root, "uploads", folder));
            File.WriteAllText(Path.Combine(_root, "uploads", folder, "a.jpg"), "x");
        }
        Assert.Equal(expected, new PublicFileProvider(_root).GetFileInfo(path).Exists);
    }

    [Fact]
    public void Owner_nid_links_are_signed_in_every_answer()
    {
        var options = new JsonSerializerOptions { TypeInfoResolver = new DefaultJsonTypeInfoResolver { Modifiers = { _files.SignLinksInJson } } };
        const string front = "/uploads/kyc/f.jpg", back = "/uploads/kyc/b.jpg";
        foreach (var json in new[]
                 {
                     JsonSerializer.Serialize(new OwnerVerificationDto { NidFrontUrl = front, NidBackUrl = back }, options),
                     JsonSerializer.Serialize(new OwnerKycSummaryDto { NidDocumentUrl = front, NidBackDocumentUrl = back }, options)
                 })
        {
            Assert.Contains(front + "?exp=", json);
            Assert.Contains(back + "?exp=", json);
        }
    }

    [Fact]
    public async Task Nobody_can_attach_a_document_that_belongs_to_someone_else()
    {
        var service = new TenantComplianceService(_t.Db);
        var (a, b) = (_t.AddUser("First"), _t.AddUser("Second"));
        await service.AddMyDocumentAsync(a.Id, new() { FileUrl = Nid });
        await Assert.ThrowsAsync<ValidationException>(() => service.AddMyDocumentAsync(b.Id, new() { FileUrl = Nid }));
    }
}
