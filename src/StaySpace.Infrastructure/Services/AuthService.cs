using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class AuthService : IAuthService
{
    private const string Pbkdf2Prefix = "PBKDF2$";
    private const int Pbkdf2Iterations = 100_000;
    private const int SaltSize = 16;
    private const int KeySize = 32;

    private readonly StaySpaceDbContext _context;
    private readonly TokenService _tokenService;

    public AuthService(StaySpaceDbContext context, TokenService tokenService)
    {
        _context = context;
        _tokenService = tokenService;
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            throw new ValidationException("Invalid email or password.");

        var email = request.Email.Trim().ToLower();
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null || !VerifyPassword(request.Password, user.PasswordHash))
        {
            throw new ValidationException("Invalid email or password.");
        }

        if (!user.IsActive)
        {
            throw new ValidationException("Account is deactivated. Please contact support.");
        }

        // Transparently upgrade legacy SHA-256 password hash to salted PBKDF2 on successful login
        if (!user.PasswordHash.StartsWith(Pbkdf2Prefix, StringComparison.Ordinal))
        {
            user.PasswordHash = HashPassword(request.Password);
            user.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);
        }

        var (token, expiresAt) = _tokenService.GenerateToken(user);

        return new AuthResponse
        {
            User = new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Role = user.Role,
                AvatarUrl = user.AvatarUrl
            },
            Token = token,
            ExpiresAt = expiresAt
        };
    }

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || request.FullName.Trim().Length < 2)
            throw new ValidationException("Full name must be at least 2 characters.");

        if (!IsValidEmail(request.Email))
            throw new ValidationException("Please enter a valid email address.");

        var digitsOnlyPhone = new string((request.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digitsOnlyPhone.Length < 10)
            throw new ValidationException("Please enter a valid mobile number (at least 10 digits).");

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 8)
            throw new ValidationException("Password must be at least 8 characters.");

        var email = request.Email.Trim().ToLower();
        var exists = await _context.Users.AnyAsync(u => u.Email.ToLower() == email, ct);
        if (exists)
        {
            throw new ValidationException("Email address is already in use.");
        }

        if (request.Role == UserRole.Police)
        {
            throw new ValidationException("Police officer accounts cannot self-register. Accounts are provisioned by StaySpace Administration.");
        }

        // Prevent privilege escalation: public registration cannot assign SuperAdmin
        var assignedRole = request.Role switch
        {
            UserRole.Owner => UserRole.Owner,
            UserRole.Tenant => UserRole.Tenant,
            _ => UserRole.Seeker
        };

        var user = new ApplicationUser
        {
            FullName = request.FullName.Trim(),
            Email = email,
            Phone = (request.Phone ?? string.Empty).Trim(),
            PasswordHash = HashPassword(request.Password),
            Role = assignedRole,
            IsActive = true,
            IsVerified = assignedRole != UserRole.Owner // Owners await KYC; Seekers/Tenants verified immediately
        };

        if (user.Role == UserRole.Owner)
        {
            user.KycDocument = new OwnerKycDocument
            {
                User = user,
                BusinessName = $"{user.FullName}'s Properties",
                NidNumber = "NID-PENDING",
                VerificationStatus = "Pending"
            };
        }

        _context.Users.Add(user);
        await _context.SaveChangesAsync(ct);

        var (token, expiresAt) = _tokenService.GenerateToken(user);

        return new AuthResponse
        {
            User = new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Role = user.Role
            },
            Token = token,
            ExpiresAt = expiresAt
        };
    }

    public Task<AuthResponse> AdminLoginAsync(LoginRequest request, CancellationToken ct = default) =>
        LoginByStrictRoleAsync(
            request,
            UserRole.SuperAdmin,
            "Invalid administrator credentials.",
            "Administrator account is deactivated.",
            ct);

    public Task<AuthResponse> PoliceLoginAsync(LoginRequest request, CancellationToken ct = default) =>
        LoginByStrictRoleAsync(
            request,
            UserRole.Police,
            "Invalid Police Officer credentials.",
            "Officer account is deactivated. Contact StaySpace Super Admin.",
            ct);

    private async Task<AuthResponse> LoginByStrictRoleAsync(
        LoginRequest request,
        UserRole requiredRole,
        string invalidMsg,
        string inactiveMsg,
        CancellationToken ct)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            throw new ValidationException(invalidMsg);

        var email = request.Email.Trim().ToLower();
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null || user.Role != requiredRole || !VerifyPassword(request.Password, user.PasswordHash))
            throw new ValidationException(invalidMsg);

        if (!user.IsActive)
            throw new ValidationException(inactiveMsg);

        if (!user.PasswordHash.StartsWith(Pbkdf2Prefix, StringComparison.Ordinal))
        {
            user.PasswordHash = HashPassword(request.Password);
            user.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);
        }

        var (token, expiresAt) = _tokenService.GenerateToken(user);

        return new AuthResponse
        {
            User = new UserDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Role = user.Role
            },
            Token = token,
            ExpiresAt = expiresAt
        };
    }

    public static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var subkey = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            KeySize);

        return $"{Pbkdf2Prefix}{Pbkdf2Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(subkey)}";
    }

    public static bool VerifyPassword(string password, string hash)
    {
        if (string.IsNullOrWhiteSpace(hash)) return false;

        if (hash.StartsWith(Pbkdf2Prefix, StringComparison.Ordinal))
        {
            var parts = hash.Split('$');
            if (parts.Length != 4 || !int.TryParse(parts[1], out var iterations))
                return false;

            try
            {
                var salt = Convert.FromBase64String(parts[2]);
                var expectedSubkey = Convert.FromBase64String(parts[3]);
                var actualSubkey = Rfc2898DeriveBytes.Pbkdf2(
                    Encoding.UTF8.GetBytes(password),
                    salt,
                    iterations,
                    HashAlgorithmName.SHA256,
                    expectedSubkey.Length);

                return CryptographicOperations.FixedTimeEquals(actualSubkey, expectedSubkey);
            }
            catch
            {
                return false;
            }
        }

        // Legacy SHA-256 support purely for pre-existing DB rows until first login re-hash
        using var sha256 = SHA256.Create();
        var legacyBytes = sha256.ComputeHash(Encoding.UTF8.GetBytes(password + "STAYSPACE_SALT_2026"));
        var legacyHash = Convert.ToBase64String(legacyBytes);
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(legacyHash),
            Encoding.UTF8.GetBytes(hash));
    }

    private static bool IsValidEmail(string? rawEmail)
    {
        if (string.IsNullOrWhiteSpace(rawEmail)) return false;
        var trimmed = rawEmail.Trim();
        try
        {
            var addr = new System.Net.Mail.MailAddress(trimmed);
            return string.Equals(addr.Address, trimmed, StringComparison.OrdinalIgnoreCase) &&
                   addr.Host.Contains('.') &&
                   !addr.Host.StartsWith('.') &&
                   !addr.Host.EndsWith('.');
        }
        catch
        {
            return false;
        }
    }
}
