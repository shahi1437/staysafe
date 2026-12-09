using System.Security.Claims;
using StaySpace.Domain.Enums;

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

    public static UserRole GetUserRole(this ClaimsPrincipal user)
    {
        var roleStr = user.FindFirstValue(ClaimTypes.Role)
                      ?? user.FindFirstValue("role");

        if (string.IsNullOrWhiteSpace(roleStr) || !Enum.TryParse<UserRole>(roleStr, ignoreCase: true, out var role))
        {
            throw new UnauthorizedAccessException("Authenticated user role claim is missing or invalid.");
        }

        return role;
    }

    public static bool CanAccessUserScope(this ClaimsPrincipal user, Guid targetUserId)
    {
        if (user.IsInRole("SuperAdmin")) return true;
        return user.GetUserId() == targetUserId;
    }
}
