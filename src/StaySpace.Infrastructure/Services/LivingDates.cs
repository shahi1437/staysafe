using System.Globalization;
using StaySpace.Application.Common.Exceptions;

namespace StaySpace.Infrastructure.Services;

/// <summary>Calendar days are kept as text, because a day in Dhaka is not a moment in time.</summary>
internal static class LivingDates
{
    public static string DhakaDay(DateTime value) => Text.AsUtc(value).AddHours(6).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static string Day(string? value) => Read(value, "yyyy-MM-dd");

    public static string Month(string? value) => Read(value, "yyyy-MM");

    private static string Read(string? value, string format) =>
        DateTime.TryParseExact(value, format, CultureInfo.InvariantCulture, DateTimeStyles.None, out var day) && day.Year is >= 2000 and <= 2100
            ? day.ToString(format, CultureInfo.InvariantCulture)
            : throw new ValidationException("তারিখ ঠিকভাবে দিন। / Please enter a valid date.");
}
