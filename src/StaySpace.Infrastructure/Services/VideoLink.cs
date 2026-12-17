using StaySpace.Application.Common.Exceptions;

namespace StaySpace.Infrastructure.Services;

/// <summary>Videos stay on sites people already know. The free hosting has no room for them, and unknown links are unsafe.</summary>
internal static class VideoLink
{
    private static readonly string[] Hosts = { "youtube.com", "youtu.be", "facebook.com", "fb.watch", "drive.google.com" };

    public static string Require(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && Hosts.Any(h => uri.Host.Equals(h, StringComparison.OrdinalIgnoreCase) || uri.Host.EndsWith("." + h, StringComparison.OrdinalIgnoreCase))
            ? uri.ToString()
            : throw new ValidationException("YouTube, Facebook বা Google Drive-এর https লিংক দিন। / Use an https link from YouTube, Facebook or Google Drive.");
}
