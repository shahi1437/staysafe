using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Application.Features.Messaging.DTOs;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization.Metadata;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Primitives;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Verification.DTOs;

namespace StaySpace.API.Extensions;

/// <summary>
/// Identity documents open only through a link that was signed for someone allowed to see them and that
/// stops working after an hour. The links are added to responses that already require the right role.
/// </summary>
public sealed partial class PrivateFiles
{
    private static readonly TimeSpan LinkLifetime = TimeSpan.FromHours(1);
    private readonly byte[] _key;

    public PrivateFiles(string secret) =>
        _key = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), "private-file-links"u8);

    [GeneratedRegex(@"^(?:https?://[^/]+)?(/uploads/(?:documents|kyc)/[A-Za-z0-9_\-]+\.(?:jpe?g|png|webp|webm|ogg|m4a))(?:\?(.*))?$", RegexOptions.IgnoreCase)]
    private static partial Regex PrivateUrl();

    /// <summary>The stored path behind a link, or null when it is not a private file.</summary>
    public static string? GetPath(string? url)
    {
        var match = PrivateUrl().Match(url?.Trim() ?? string.Empty);
        return match.Success ? match.Groups[1].Value : null;
    }

    public string? Sign(string? url)
    {
        if (GetPath(url) is not { } path) return url;
        var expires = DateTimeOffset.UtcNow.Add(LinkLifetime).ToUnixTimeSeconds();
        return $"{path}?exp={expires}&sig={Signature(path, expires)}";
    }

    public bool IsValid(string path, string? expires, string? signature) =>
        long.TryParse(expires, out var until)
        && until > DateTimeOffset.UtcNow.ToUnixTimeSeconds()
        && CryptographicOperations.FixedTimeEquals(
            Encoding.ASCII.GetBytes(Signature(path, until)), Encoding.ASCII.GetBytes(signature ?? string.Empty));

    public bool IsValidLink(string? url)
    {
        var match = PrivateUrl().Match(url?.Trim() ?? string.Empty);
        if (!match.Success) return false;
        var query = new QueryCollection(QueryHelpers.ParseQuery(match.Groups[2].Value));
        return IsValid(match.Groups[1].Value, query["exp"], query["sig"]);
    }

    /// <summary>Signs document links wherever these DTOs are returned, so no endpoint can forget to.</summary>
    public void SignLinksInJson(JsonTypeInfo type)
    {
        string[] names = type.Type == typeof(TenantDocumentDto) ? [nameof(TenantDocumentDto.FileUrl)]
            : type.Type == typeof(OwnerKycSummaryDto) ? [nameof(OwnerKycSummaryDto.NidDocumentUrl), nameof(OwnerKycSummaryDto.NidBackDocumentUrl)]
            : type.Type == typeof(OwnerVerificationDto) ? [nameof(OwnerVerificationDto.NidFrontUrl), nameof(OwnerVerificationDto.NidBackUrl)]
            : type.Type == typeof(HandoverPhotoDto) ? [nameof(HandoverPhotoDto.Url)]
            : type.Type == typeof(ChatMessageDto) ? [nameof(ChatMessageDto.AttachmentUrl)]
            : [];

        foreach (var name in names)
        {
            var property = type.Properties.Single(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase));
            var read = property.Get!;
            property.Get = dto => Sign((string?)read(dto));
        }
    }

    private string Signature(string path, long expires) =>
        Convert.ToHexString(HMACSHA256.HashData(_key, Encoding.UTF8.GetBytes($"{path}|{expires}")));
}

/// <summary>Serves wwwroot, but from the uploads folder only the kinds of photos meant for everyone.</summary>
public sealed class PublicFileProvider : IFileProvider
{
    private static readonly HashSet<string> PublicUploads = new(StringComparer.OrdinalIgnoreCase) { "properties", "deposits", "thumbs" };
    private readonly PhysicalFileProvider _files;

    public PublicFileProvider(string root) => _files = new PhysicalFileProvider(root);

    public IFileInfo GetFileInfo(string subpath)
    {
        var file = _files.GetFileInfo(subpath);
        // The check uses the real location on disk, because one file can be reached through several spellings.
        // "~" is refused because Windows also answers to short names such as DOCUME~1.
        if (file.PhysicalPath == null || subpath.Contains('~')) return new NotFoundFileInfo(subpath);

        var parts = Path.GetRelativePath(_files.Root, Path.GetFullPath(file.PhysicalPath))
            .Split(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        var isPrivate = parts[0].Equals("uploads", StringComparison.OrdinalIgnoreCase)
                        && (parts.Length < 3 || !PublicUploads.Contains(parts[1]));
        return isPrivate ? new NotFoundFileInfo(subpath) : file;
    }

    public IDirectoryContents GetDirectoryContents(string subpath) => NotFoundDirectoryContents.Singleton;

    public IChangeToken Watch(string filter) => _files.Watch(filter);
}
