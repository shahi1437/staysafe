using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// One-click sign-in for presentations. It only ever opens its own three accounts, which are made on first use,
/// so nobody's real account or tenants can be reached through it. There is no demo admin on purpose.
/// Set Auth:DemoLogin to "false" to switch it off.
/// </summary>
public class DemoAccountService
{
    public const string EmailDomain = "@staysafe.invalid";

    private const string FlatTitle = "Demo Flat (for presentation)";
    private static readonly SemaphoreSlim OneAtATime = new(1, 1);

    private readonly StaySpaceDbContext _context;
    private readonly TokenService _tokens;
    private readonly IConfiguration _config;
    private readonly ILogger<DemoAccountService> _logger;

    public DemoAccountService(StaySpaceDbContext context, TokenService tokens, IConfiguration config, ILogger<DemoAccountService> logger) =>
        (_context, _tokens, _config, _logger) = (context, tokens, config, logger);

    public bool IsEnabled => !string.Equals(_config["Auth:DemoLogin"], "false", StringComparison.OrdinalIgnoreCase);

    public async Task<AuthResponse> SignInAsync(UserRole role, CancellationToken ct = default)
    {
        if (!IsEnabled)
            throw new ValidationException("Demo login is switched off.");
        if (role is not (UserRole.Seeker or UserRole.Tenant or UserRole.Owner))
            throw new ValidationException("Demo login is available for Seeker, Tenant and Owner only.");

        Guid userId;
        await OneAtATime.WaitAsync(ct);
        try
        {
            userId = (await EnsureUserAsync(role, ct)).Id;
            if (role != UserRole.Seeker)
            {
                var owner = role == UserRole.Owner ? userId : (await EnsureUserAsync(UserRole.Owner, ct)).Id;
                var tenant = role == UserRole.Tenant ? userId : (await EnsureUserAsync(UserRole.Tenant, ct)).Id;
                try
                {
                    await EnsureTenancyAsync(owner, tenant, ct);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    // The sample flat is only there to have something to show; signing in must still work.
                    _logger.LogWarning(ex, "Could not prepare the demo flat.");
                }
            }
        }
        finally
        {
            OneAtATime.Release();
        }

        _context.ChangeTracker.Clear();
        var user = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        var (token, expiresAt) = _tokens.GenerateToken(user);
        return new AuthResponse
        {
            User = new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Role = user.Role,
                AvatarUrl = user.AvatarUrl,
                IsEmailVerified = user.IsEmailVerified
            },
            Token = token,
            ExpiresAt = expiresAt
        };
    }

    private async Task<ApplicationUser> EnsureUserAsync(UserRole role, CancellationToken ct)
    {
        // ".invalid" can never be a real mailbox, so nobody can register this address or reset its password.
        var email = $"demo.{role.ToString().ToLowerInvariant()}{EmailDomain}";
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email, ct);
        if (user == null)
        {
            user = new ApplicationUser
            {
                FullName = $"Demo {role}",
                Email = email,
                Phone = $"0100000000{(int)role}",
                PasswordHash = AuthService.HashPassword(Convert.ToHexString(RandomNumberGenerator.GetBytes(32))),
                EmailVerifiedAt = DateTime.UtcNow
            };
            if (role == UserRole.Owner)
            {
                user.KycDocument = new OwnerKycDocument
                {
                    BusinessName = "Demo Owner's Properties",
                    NidNumber = "DEMO-NO-NID",
                    VerificationStatus = "Verified",
                    VerifiedAt = DateTime.UtcNow
                };
            }
            _context.Users.Add(user);
        }

        // A demo visitor may have changed these.
        user.Role = role;
        user.IsActive = true;
        user.IsVerified = true;
        user.IsEmailVerified = true;
        user.IsDeleted = false;
        await _context.SaveChangesAsync(ct);
        return user;
    }

    /// <summary>The demo tenant lives in the demo owner's flat, so bills, agreement and deposit have something to show.</summary>
    private async Task EnsureTenancyAsync(Guid ownerId, Guid tenantId, CancellationToken ct)
    {
        if (await Tenancies.ActiveBookings(_context).AnyAsync(b => b.SeekerId == tenantId && b.Property.OwnerId == ownerId, ct))
            return;

        var flat = await _context.Properties.FirstOrDefaultAsync(p => p.OwnerId == ownerId && p.Title == FlatTitle && !p.IsDeleted, ct);
        if (flat == null)
        {
            var id = await new PropertyService(_context).CreatePropertyAsync(ownerId, new()
            {
                Title = FlatTitle,
                Description = "A sample flat for showing how StaySpace works. It is not for rent.",
                Address = "Demo Road 1",
                Area = "Dhanmondi",
                City = "Dhaka",
                RentalTarget = RentalTarget.PerSeat,
                BaseRent = 6000,
                TotalFloors = 1,
                TotalRooms = 2,
                Amenities = new() { "WiFi" }
            }, ct);
            flat = await _context.Properties.FirstAsync(p => p.Id == id, ct);
        }

        var seatId = await _context.Seats
            .Where(s => s.Room.PropertyId == flat.Id && s.Status == SeatStatus.Available && !s.IsDeleted)
            .Select(s => s.Id).FirstOrDefaultAsync(ct);
        if (seatId == Guid.Empty) return;

        // Only an approved listing can be booked. It goes back to unapproved right after, so the public never sees it.
        (flat.IsApproved, flat.IsActive) = (true, true);
        await _context.SaveChangesAsync(ct);
        try
        {
            var bookings = new BookingService(_context);
            var bookingId = await bookings.CreateBookingRequestAsync(tenantId, new() { PropertyId = flat.Id, SeatId = seatId, MoveInDate = DateTime.UtcNow }, ct);
            await bookings.UpdateBookingStatusAsync(bookingId, ownerId, BookingStatus.Approved, ct: ct);
            await bookings.CheckInTenantAsync(bookingId, ownerId, ct);
        }
        finally
        {
            _context.ChangeTracker.Clear();
            await _context.Properties.Where(p => p.Id == flat.Id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.IsApproved, false), CancellationToken.None);
        }
    }
}
