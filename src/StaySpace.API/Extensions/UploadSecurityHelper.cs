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

    private const long MaxVoiceBytes = 1024 * 1024;

    /// <summary>A short voice message. The extension comes from the contents, not from the name that was sent.</summary>
    public static async Task<string> SaveValidatedVoiceAsync(IFormFile file, string? webRootPath, string contentRootPath, string subFolder, CancellationToken ct)
    {
        if (file.Length is 0 or > MaxVoiceBytes)
            throw new ValidationException("ভয়েস ১ MB-এর ছোট হতে হবে। / A voice message can be 1 MB at most.");

        var header = new byte[12];
        await using (var peek = file.OpenReadStream())
            await peek.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        var ext = header.AsSpan().StartsWith(new byte[] { 0x1A, 0x45, 0xDF, 0xA3 }) ? ".webm"
            : header.AsSpan().StartsWith("OggS"u8) ? ".ogg"
            : header.AsSpan(4).StartsWith("ftyp"u8) ? ".m4a"
            : throw new ValidationException("This is not a voice recording.");

        var root = string.IsNullOrWhiteSpace(webRootPath) ? Path.Combine(contentRootPath, "wwwroot") : webRootPath;
        var folder = Path.Combine(root, "uploads", subFolder);
        Directory.CreateDirectory(folder);
        var name = $"{Guid.NewGuid():N}{ext}";
        await using var stream = new FileStream(Path.Combine(folder, name), FileMode.Create);
        await file.CopyToAsync(stream, ct);
        return $"/uploads/{subFolder}/{name}";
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
