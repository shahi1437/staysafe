using System.Buffers.Binary;
using System.Security.Cryptography;

namespace StaySpace.Infrastructure.Services;

/// <summary>Six-digit codes from an authenticator app (RFC 6238), without any paid service.</summary>
public static class TwoFactor
{
    private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    public static string NewSecret() =>
        string.Concat(RandomNumberGenerator.GetBytes(32).Select(b => Alphabet[b & 31]));

    public static string Uri(string secret, string email) =>
        $"otpauth://totp/{System.Uri.EscapeDataString($"StaySpace:{email}")}?secret={secret}&issuer=StaySpace";

    public static bool IsValidSecret(string? secret) => secret is { Length: 32 } && secret.All(Alphabet.Contains);

    /// <summary>Accepts the code before and after the current one, because phone clocks are never exact.</summary>
    public static bool Verify(string secret, string? code, DateTimeOffset? at = null)
    {
        var typed = new string((code ?? string.Empty).Where(char.IsAsciiDigit).ToArray());
        if (typed.Length != 6) return false;
        var step = (at ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds() / 30;
        return Enumerable.Range(-1, 3).Any(i => CryptographicOperations.FixedTimeEquals(
            System.Text.Encoding.ASCII.GetBytes(Code(secret, step + i)), System.Text.Encoding.ASCII.GetBytes(typed)));
    }

    public static string Code(string secret, long step)
    {
        Span<byte> counter = stackalloc byte[8];
        BinaryPrimitives.WriteInt64BigEndian(counter, step);
        var hash = HMACSHA1.HashData(Decode(secret), counter);
        var offset = hash[^1] & 15;
        var number = BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(offset, 4)) & int.MaxValue;
        return (number % 1_000_000).ToString("D6");
    }

    private static byte[] Decode(string secret)
    {
        var bytes = new List<byte>();
        var (buffer, bits) = (0, 0);
        foreach (var letter in secret)
        {
            buffer = (buffer << 5 | Alphabet.IndexOf(letter)) & 0xFFFF;
            bits += 5;
            if (bits < 8) continue;
            bits -= 8;
            bytes.Add((byte)(buffer >> bits));
        }
        return bytes.ToArray();
    }
}
