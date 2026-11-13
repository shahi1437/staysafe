using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class AuthService : IAuthService
{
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
        var email = request.Email.Trim().ToLower();
        var exists = await _context.Users.AnyAsync(u => u.Email.ToLower() == email, ct);
        if (exists)
        {
            throw new ValidationException("Email address is already in use.");
        }

        var user = new ApplicationUser
        {
            FullName = request.FullName.Trim(),
            Email = email,
            Phone = request.Phone.Trim(),
            PasswordHash = HashPassword(request.Password),
            Role = request.Role == UserRole.Owner ? UserRole.Owner : UserRole.Seeker,
            IsActive = true,
            IsVerified = request.Role != UserRole.Owner // Seekers verified immediately, owners go through KYC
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

    public async Task<AuthResponse> AdminLoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var email = request.Email.Trim().ToLower();
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null || user.Role != UserRole.SuperAdmin || !VerifyPassword(request.Password, user.PasswordHash))
        {
            throw new ValidationException("Invalid administrator credentials.");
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
        using var sha256 = SHA256.Create();
        var bytes = sha256.ComputeHash(Encoding.UTF8.GetBytes(password + "STAYSPACE_SALT_2026"));
        return Convert.ToBase64String(bytes);
    }

    public static bool VerifyPassword(string password, string hash)
    {
        return HashPassword(password) == hash;
    }
}

