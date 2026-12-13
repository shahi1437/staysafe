namespace StaySpace.Infrastructure.Services;

internal static class Text
{
    public static string Clip(string? value, int max)
    {
        var trimmed = (value ?? string.Empty).Trim();
        return trimmed.Length <= max ? trimmed : trimmed[..max];
    }

    public static string FirstName(string? fullName)
    {
        var first = (fullName ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        return string.IsNullOrEmpty(first) ? "Member" : first;
    }

    /// <summary>SQLite returns dates without a zone and Npgsql's legacy mode returns local time; clients need UTC.</summary>
    public static DateTime AsUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
