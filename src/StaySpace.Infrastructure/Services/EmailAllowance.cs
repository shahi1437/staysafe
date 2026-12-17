namespace StaySpace.Infrastructure.Services;

/// <summary>
/// The free email plan allows 300 a day. Routine messages may use 180 of them, so sign-up codes and SOS alerts
/// always have room. A routine message that is skipped still arrives as a notification inside the site.
/// </summary>
public static class EmailAllowance
{
    public const int RoutinePerDay = 180;
    private static readonly object Gate = new();
    private static DateTime _day;
    private static int _used;

    public static bool TryUseRoutine(DateTime? at = null)
    {
        lock (Gate)
        {
            var today = (at ?? DateTime.UtcNow).Date;
            if (_day != today) (_day, _used) = (today, 0);
            if (_used >= RoutinePerDay) return false;
            _used++;
            return true;
        }
    }
}
