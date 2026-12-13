using System.Security.Claims;

namespace StaySpace.API.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal user)
    {
        var idStr = user.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? user.FindFirstValue("nameid")
                    ?? user.FindFirstValue("sub");

        if (string.IsNullOrWhiteSpace(idStr) || !Guid.TryParse(idStr, out var userId))
        {
            throw new UnauthorizedAccessException("Authenticated user identity claim is missing or invalid.");
        }

        return userId;
    }

    /// <summary>For pages anyone may open: the visitor's id, or null when they are not signed in.</summary>
    public static Guid? GetUserIdOrNull(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public static bool CanAccessUserScope(this ClaimsPrincipal user, Guid targetUserId)
    {
        if (user.IsInRole("SuperAdmin")) return true;
        return user.GetUserId() == targetUserId;
    }
}
