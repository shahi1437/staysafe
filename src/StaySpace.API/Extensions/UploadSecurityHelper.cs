using Microsoft.AspNetCore.Http;
using StaySpace.Application.Common.Exceptions;

namespace StaySpace.API.Extensions;

/// <summary>
/// Validates uploaded image payloads using strict size caps, extensions, MIME types, and file-header magic bytes.
/// </summary>
public static class UploadSecurityHelper
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
        { ".jpg", ".jpeg", ".png", ".webp" };

    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
        { "image/jpeg", "image/jpg", "image/png", "image/webp" };

    public static async Task<(string Url, string FileName, long SizeBytes, string ContentType)> SaveValidatedImageAsync(
        IFormFile file,
        string? webRootPath,
        string contentRootPath,
        string subFolder,
        long maxBytes,
        CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            throw new ValidationException("No image file provided.");

        if (file.Length > maxBytes)
            throw new ValidationException($"Image exceeds maximum allowed size of {maxBytes / (1024 * 1024)} MB.");

        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType))
            throw new ValidationException("Invalid file format. Only JPG, PNG, and WebP images are permitted.");

        var header = new byte[12];
        await using (var peek = file.OpenReadStream())
        {
            var read = await peek.ReadAsync(header.AsMemory(0, header.Length), ct);
            if (!IsValidImageMagicBytes(header, read, ext))
                throw new ValidationException("File contents do not match a valid JPG, PNG, or WebP image signature.");
        }

        var webRoot = string.IsNullOrWhiteSpace(webRootPath)
            ? Path.Combine(contentRootPath, "wwwroot")
            : webRootPath;

        var uploadDir = Path.Combine(webRoot, "uploads", subFolder);
        Directory.CreateDirectory(uploadDir);

        var fileName = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(uploadDir, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream, ct);

        return ($"/uploads/{subFolder}/{fileName}", fileName, file.Length, file.ContentType);
    }

    public static async Task<(string Url, string FileName, long SizeBytes, string ContentType)> SavePrivateDocumentAsync(
        IFormFile file,
        string contentRootPath,
        string subFolder,
        Guid ownerUserId,
        long maxBytes,
        CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            throw new ValidationException("No document file provided.");

        if (file.Length > maxBytes)
            throw new ValidationException($"Document exceeds maximum allowed size of {maxBytes / (1024 * 1024)} MB.");

        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType))
            throw new ValidationException("Invalid file format. Only JPG, PNG, and WebP images are permitted.");

        var header = new byte[12];
        await using (var peek = file.OpenReadStream())
        {
            var read = await peek.ReadAsync(header.AsMemory(0, header.Length), ct);
            if (!IsValidImageMagicBytes(header, read, ext))
                throw new ValidationException("File contents do not match a valid JPG, PNG, or WebP image signature.");
        }

        var privateDir = Path.Combine(contentRootPath, "App_Data", "private-uploads", subFolder);
        Directory.CreateDirectory(privateDir);

        var fileName = $"{ownerUserId:N}_{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(privateDir, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream, ct);

        return ($"/api/v1/client/tenant-compliance/files/{fileName}", fileName, file.Length, file.ContentType);
    }

    public static string? ResolvePrivateDocumentPath(
        string contentRootPath,
        string? webRootPath,
        string subFolder,
        string fileUrlOrName)
    {
        var safeFileName = Path.GetFileName(fileUrlOrName ?? string.Empty);
        if (string.IsNullOrWhiteSpace(safeFileName) || safeFileName.Contains(".."))
            return null;

        var privateBase = Path.GetFullPath(Path.Combine(contentRootPath, "App_Data", "private-uploads", subFolder));
        var primaryPath = Path.GetFullPath(Path.Combine(privateBase, safeFileName));
        if (primaryPath.StartsWith(privateBase, StringComparison.OrdinalIgnoreCase) && File.Exists(primaryPath))
            return primaryPath;

        // Legacy fallback for pre-migration documents stored under wwwroot/uploads/{documents|kyc}
        var webRoot = string.IsNullOrWhiteSpace(webRootPath)
            ? Path.Combine(contentRootPath, "wwwroot")
            : webRootPath;

        foreach (var legacyFolder in new[] { subFolder, "kyc", "documents" })
        {
            var legacyBase = Path.GetFullPath(Path.Combine(webRoot, "uploads", legacyFolder));
            var legacyPath = Path.GetFullPath(Path.Combine(legacyBase, safeFileName));
            if (legacyPath.StartsWith(legacyBase, StringComparison.OrdinalIgnoreCase) && File.Exists(legacyPath))
                return legacyPath;
        }

        return null;
    }

    public static string GetImageContentType(string filePath)
    {
        return Path.GetExtension(filePath).ToLowerInvariant() switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => "image/jpeg"
        };
    }

    private static bool IsValidImageMagicBytes(byte[] header, int bytesRead, string ext)
    {
        if (ext is ".jpg" or ".jpeg")
            return bytesRead >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;

        if (ext == ".png")
            return bytesRead >= 8 &&
                   header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
                   header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A;

        if (ext == ".webp")
            return bytesRead >= 12 &&
                   header[0] == (byte)'R' && header[1] == (byte)'I' && header[2] == (byte)'F' && header[3] == (byte)'F' &&
                   header[8] == (byte)'W' && header[9] == (byte)'E' && header[10] == (byte)'B' && header[11] == (byte)'P';

        return false;
    }
}
