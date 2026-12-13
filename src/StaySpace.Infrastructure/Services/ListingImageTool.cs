using System.Numerics;
using System.Text.RegularExpressions;
using SkiaSharp;

namespace StaySpace.Infrastructure.Services;

/// <summary>Reads listing photos that were uploaded to this server. It never opens a link to another site.</summary>
public static partial class ListingImageTool
{
    private const long MaxPixels = 40_000_000;
    private static readonly int[] AllowedWidths = { 320, 480, 640 };

    [GeneratedRegex(@"^/uploads/properties/([A-Za-z0-9\-]+\.(?:jpe?g|png|webp))$", RegexOptions.IgnoreCase)]
    private static partial Regex LocalPhotoPattern();

    /// <summary>Full path of an uploaded listing photo, or null for anything else.</summary>
    public static string? ResolveLocalPath(string webRootPath, string? imageUrl)
    {
        var match = LocalPhotoPattern().Match(imageUrl ?? string.Empty);
        if (!match.Success) return null;
        var path = Path.Combine(webRootPath, "uploads", "properties", match.Groups[1].Value);
        return File.Exists(path) ? path : null;
    }

    /// <summary>64-bit difference hash. Resized or re-saved copies of a photo give nearly the same value.</summary>
    public static long? ComputeHash(string path)
    {
        try
        {
            using var photo = Load(path);
            if (photo == null) return null;
            // Halving in steps averages the pixels, which keeps the hash stable between copies of different size.
            using var small = photo.Resize(new SKImageInfo(9, 8), new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
            if (small == null) return null;

            ulong hash = 0;
            for (var y = 0; y < 8; y++)
                for (var x = 0; x < 8; x++)
                    hash = (hash << 1) | (Brightness(small.GetPixel(x, y)) > Brightness(small.GetPixel(x + 1, y)) ? 1UL : 0UL);
            return unchecked((long)hash);
        }
        catch (Exception ex) when (IsUnreadable(ex))
        {
            return null;
        }
    }

    public static int Distance(long a, long b) => BitOperations.PopCount(unchecked((ulong)(a ^ b)));

    /// <summary>Path of a small WebP copy for low-data mode, made once and then reused.</summary>
    public static string? GetThumbnail(string webRootPath, string? imageUrl, int width)
    {
        if (!AllowedWidths.Contains(width)) return null;
        var source = ResolveLocalPath(webRootPath, imageUrl);
        if (source == null) return null;

        var folder = Path.Combine(webRootPath, "uploads", "thumbs");
        var target = Path.Combine(folder, $"{Path.GetFileNameWithoutExtension(source)}-{width}.webp");
        if (File.Exists(target)) return target;

        try
        {
            using var photo = Load(source);
            if (photo == null) return null;
            var finalWidth = Math.Min(width, photo.Width);
            var finalHeight = Math.Max(1, (int)Math.Round(photo.Height * (finalWidth / (double)photo.Width)));
            using var small = photo.Resize(new SKImageInfo(finalWidth, finalHeight), new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
            using var data = small?.Encode(SKEncodedImageFormat.Webp, 55);
            if (data == null) return null;

            Directory.CreateDirectory(folder);
            var temporary = $"{target}.{Guid.NewGuid():N}.tmp";
            File.WriteAllBytes(temporary, data.ToArray());
            File.Move(temporary, target, overwrite: true);
            return target;
        }
        catch (Exception ex) when (IsUnreadable(ex))
        {
            return null;
        }
    }

    private static SKBitmap? Load(string path)
    {
        using var codec = SKCodec.Create(path);
        if (codec == null || (long)codec.Info.Width * codec.Info.Height > MaxPixels) return null;
        // Only formats that can be uploaded are ever decoded.
        if (codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png or SKEncodedImageFormat.Webp)) return null;

        var bitmap = SKBitmap.Decode(codec);
        return bitmap == null ? null : Upright(bitmap, codec.EncodedOrigin);
    }

    /// <summary>Phones store portrait photos sideways with a rotation note; small copies lose the note.</summary>
    private static SKBitmap Upright(SKBitmap bitmap, SKEncodedOrigin origin)
    {
        var degrees = origin switch
        {
            SKEncodedOrigin.RightTop => 90,
            SKEncodedOrigin.BottomRight => 180,
            SKEncodedOrigin.LeftBottom => 270,
            _ => 0
        };
        if (degrees == 0) return bitmap;

        using (bitmap)
        {
            var sideways = degrees != 180;
            var turned = new SKBitmap(sideways ? bitmap.Height : bitmap.Width, sideways ? bitmap.Width : bitmap.Height);
            using var canvas = new SKCanvas(turned);
            canvas.Translate(turned.Width / 2f, turned.Height / 2f);
            canvas.RotateDegrees(degrees);
            canvas.Translate(-bitmap.Width / 2f, -bitmap.Height / 2f);
            canvas.DrawBitmap(bitmap, 0, 0);
            return turned;
        }
    }

    private static int Brightness(SKColor c) => c.Red * 299 + c.Green * 587 + c.Blue * 114;

    // The last two mean the graphics library itself could not start on this server; listings must keep working without it.
    private static bool IsUnreadable(Exception ex) =>
        ex is IOException or UnauthorizedAccessException or ArgumentException or TypeInitializationException or DllNotFoundException;
}
