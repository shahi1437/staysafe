using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Police;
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
        var email = request.Email.Trim().ToLower();
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null && email.EndsWith("@stayspace.com"))
        {
            var altEmail = email.Replace("@stayspace.com", "@diu.edu.bd");
            user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == altEmail && !u.IsDeleted, ct);
        }
        else if (user == null && email.EndsWith("@diu.edu.bd"))
        {
            var altEmail = email.Replace("@diu.edu.bd", "@stayspace.com");
            user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == altEmail && !u.IsDeleted, ct);
        }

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

        if (string.IsNullOrWhiteSpace(request.Email) || !request.Email.Contains('@'))
            throw new ValidationException("Please enter a valid email address.");

        if (string.IsNullOrWhiteSpace(request.Phone) || request.Phone.Trim().Length < 10)
            throw new ValidationException("Please enter a valid mobile number (at least 10 digits).");

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6)
            throw new ValidationException("Password must be at least 6 characters.");

        var email = request.Email.Trim().ToLower();
        var exists = await _context.Users.AnyAsync(u => u.Email.ToLower() == email, ct);
        if (exists)
        {
            throw new ValidationException("Email address is already in use.");
        }

        // Prevent privilege escalation: public registration cannot assign SuperAdmin
        var assignedRole = request.Role switch
        {
            UserRole.Owner => UserRole.Owner,
            UserRole.Tenant => UserRole.Tenant,
            UserRole.Police => UserRole.Police,
            _ => UserRole.Seeker
        };

        var user = new ApplicationUser
        {
            FullName = request.FullName.Trim(),
            Email = email,
            Phone = request.Phone.Trim(),
            PasswordHash = HashPassword(request.Password),
            Role = assignedRole,
            IsActive = true,
            IsVerified = assignedRole != UserRole.Owner && assignedRole != UserRole.Police // Seekers/tenants verified immediately; Owners (KYC) & Police (Badge) require Admin verification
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
        else if (user.Role == UserRole.Police)
        {
            user.PoliceProfile = new PoliceOfficerProfile
            {
                User = user,
                BadgeNumber = string.IsNullOrWhiteSpace(request.BadgeNumber) ? $"BDG-{Guid.NewGuid().ToString()[..6].ToUpper()}" : request.BadgeNumber.Trim(),
                Rank = string.IsNullOrWhiteSpace(request.Rank) ? "Sub-Inspector" : request.Rank.Trim(),
                ThanaName = string.IsNullOrWhiteSpace(request.ThanaName) ? "Dhanmondi Model Thana" : request.ThanaName.Trim(),
                District = string.IsNullOrWhiteSpace(request.District) ? "Dhaka" : request.District.Trim(),
                VerificationStatus = "Pending"
            };

            _context.AuditLogs.Add(new AuditLog
            {
                ActorId = user.Id,
                ActorEmail = user.Email,
                Action = "POLICE_ACCOUNT_REGISTERED",
                TargetType = "PoliceOfficerProfile",
                TargetId = user.PoliceProfile.Id.ToString(),
                Details = $"Police Officer {user.FullName} ({user.PoliceProfile.BadgeNumber}, {user.PoliceProfile.ThanaName}) registered; awaiting Admin verification."
            });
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

    public async Task<AuthResponse> AdminLoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var email = request.Email.Trim().ToLower();
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null || user.Role != UserRole.SuperAdmin || !VerifyPassword(request.Password, user.PasswordHash))
        {
            throw new ValidationException("Invalid administrator credentials.");
        }

        if (!user.IsActive)
        {
            throw new ValidationException("Administrator account is deactivated.");
        }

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
}
