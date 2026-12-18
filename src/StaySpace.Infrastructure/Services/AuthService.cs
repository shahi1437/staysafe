using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Persistence.Seeders;

namespace StaySpace.Infrastructure.Services;

public class AuthService : IAuthService
{
    private const string Pbkdf2Prefix = "PBKDF2$";
    private const int Pbkdf2Iterations = 100_000;
    private const int SaltSize = 16;
    private const int KeySize = 32;

    private const int MaxFailedLogins = 10;
    private const int MaxOtpsPerHour = 6;
    private static readonly TimeSpan FailedLoginWindow = TimeSpan.FromMinutes(15);
    private static readonly ConcurrentDictionary<string, (int Count, DateTime Since)> FailedLogins = new();

    private readonly StaySpaceDbContext _context;
    private readonly TokenService _tokenService;
    private readonly IEmailDeliveryService _emailService;
    private readonly IConfiguration? _config;

    public AuthService(StaySpaceDbContext context, TokenService tokenService)
        : this(
            context,
            tokenService,
            new BrevoEmailDeliveryService(null),
            null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public AuthService(
        StaySpaceDbContext context,
        TokenService tokenService,
        IEmailDeliveryService emailService,
        IConfiguration? config)
    {
        _context = context;
        _tokenService = tokenService;
        _emailService = emailService;
        _config = config;
    }

    private bool RequireEmailVerification =>
        string.Equals(_config?["Auth:RequireEmailOtpVerification"], "true", StringComparison.OrdinalIgnoreCase) ||
        !string.IsNullOrWhiteSpace(_config?["Email:BrevoApiKey"]);

    /// <summary>Counted per account, because an attacker can change the visitor address but not the account.</summary>
    private static void EnsureLoginAllowed(string email)
    {
        if (FailedLogins.TryGetValue(email, out var f) && f.Count >= MaxFailedLogins && DateTime.UtcNow - f.Since < FailedLoginWindow)
            throw new ValidationException("Too many failed sign-in attempts. Please try again in 15 minutes or reset your password.");
    }

    private static void CountFailedLogin(string email)
    {
        var now = DateTime.UtcNow;
        // Made-up addresses must not fill the memory.
        if (FailedLogins.Count > 10_000)
            foreach (var old in FailedLogins.Where(x => now - x.Value.Since > FailedLoginWindow).ToList())
                FailedLogins.TryRemove(old.Key, out _);
        FailedLogins.AddOrUpdate(email, (1, now), (_, f) => now - f.Since > FailedLoginWindow ? (1, now) : (f.Count + 1, f.Since));
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        EnsureLoginAllowed(email);
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null || !VerifyPassword(request.Password, user.PasswordHash))
        {
            CountFailedLogin(email);
            throw new ValidationException("Invalid email or password.");
        }
        FailedLogins.TryRemove(email, out _);

        if (!user.IsActive)
        {
            throw new ValidationException("Account is deactivated. Please contact support.");
        }

        if (RequireEmailVerification && !user.IsEmailVerified)
        {
            throw new ValidationException("Email is not verified yet. Please enter your 6-digit verification OTP to activate your account.");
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
                AvatarUrl = user.AvatarUrl,
                IsEmailVerified = user.IsEmailVerified
            },
            Token = token,
            ExpiresAt = expiresAt
        };
    }

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || request.FullName.Trim().Length < 2)
            throw new ValidationException("Full name must be at least 2 characters.");

        if (string.IsNullOrWhiteSpace(request.Phone) || request.Phone.Trim().Length < 10)
            throw new ValidationException("Please enter a valid mobile number (at least 10 digits).");

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6)
            throw new ValidationException("Password must be at least 6 characters.");

        var emailCheck = await _emailService.ValidateEmailDeliverabilityAsync(request.Email, ct);
        if (!emailCheck.IsValid)
            throw new ValidationException(emailCheck.Error ?? "Please enter a valid deliverable email address.");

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

        var email = request.Email.Trim().ToLowerInvariant();
        var existingUser = await _context.Users
            .Include(u => u.KycDocument)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);

        // Only an unfinished sign-up may be repeated. Staff and switched-off accounts must never be taken over this way.
        if (existingUser != null && (existingUser.IsEmailVerified || !existingUser.IsActive || existingUser.IsDeleted
                                     || existingUser.Role is UserRole.SuperAdmin or UserRole.Police))
        {
            throw new ValidationException("Email address is already in use.");
        }

        var requireOtp = RequireEmailVerification;
        ApplicationUser user;

        if (existingUser != null)
        {
            existingUser.FullName = request.FullName.Trim();
            existingUser.Phone = request.Phone.Trim();
            existingUser.PasswordHash = HashPassword(request.Password);
            existingUser.Role = assignedRole;
            existingUser.IsActive = true;
            existingUser.IsVerified = assignedRole != UserRole.Owner;
            existingUser.IsEmailVerified = !requireOtp;
            existingUser.EmailVerifiedAt = requireOtp ? null : DateTime.UtcNow;
            existingUser.UpdatedAt = DateTime.UtcNow;
            user = existingUser;
        }
        else
        {
            user = new ApplicationUser
            {
                FullName = request.FullName.Trim(),
                Email = email,
                Phone = request.Phone.Trim(),
                PasswordHash = HashPassword(request.Password),
                Role = assignedRole,
                IsActive = true,
                IsVerified = assignedRole != UserRole.Owner,
                IsEmailVerified = !requireOtp,
                EmailVerifiedAt = requireOtp ? null : DateTime.UtcNow
            };

            if (user.Role == UserRole.Owner)
            {
                user.KycDocument = new OwnerKycDocument
                {
                    User = user,
                    BusinessName = $"{user.FullName}'s Properties",
                    NidNumber = OwnerVerificationService.NoNid,
                    VerificationStatus = "Pending"
                };
            }

            _context.Users.Add(user);
        }

        await _context.SaveChangesAsync(ct);

        if (requireOtp)
        {
            var dispatch = await IssueOtpInternalAsync(user.Id, user.Email, user.FullName, "EmailVerification", enforceCooldown: existingUser != null, ct);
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
                    IsEmailVerified = false
                },
                Token = string.Empty,
                ExpiresAt = DateTime.UtcNow,
                RequiresEmailVerification = true,
                VerificationHint = dispatch.Message,
                DevOtpPreview = dispatch.DevOtpPreview
            };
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
                AvatarUrl = user.AvatarUrl,
                IsEmailVerified = user.IsEmailVerified
            },
            Token = token,
            ExpiresAt = expiresAt
        };
    }

    public async Task<AuthResponse> VerifyEmailOtpAsync(VerifyEmailOtpRequest request, CancellationToken ct = default)
    {
        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("Account not found for this email address.");
        // Staff have their own sign-in with more steps; this must not become a way around it.
        if (user.Role is UserRole.SuperAdmin or UserRole.Police || !user.IsActive)
            throw new NotFoundException("Account not found for this email address.");

        await ConsumeOtpInternalAsync(email, "EmailVerification", request.OtpCode, ct);

        user.IsEmailVerified = true;
        user.EmailVerifiedAt ??= DateTime.UtcNow;
        user.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = user.Id,
            ActorEmail = user.Email,
            Action = "EMAIL_VERIFIED_OTP",
            TargetType = "User",
            TargetId = user.Id.ToString(),
            Details = $"Verified email ownership for {user.Email} via 6-digit OTP."
        });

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
                Role = user.Role,
                AvatarUrl = user.AvatarUrl,
                IsEmailVerified = true
            },
            Token = token,
            ExpiresAt = expiresAt,
            RequiresEmailVerification = false
        };
    }

    public async Task<OtpDispatchResponse> ResendEmailOtpAsync(ResendEmailOtpRequest request, CancellationToken ct = default)
    {
        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("Account not found for this email.");

        if (user.IsEmailVerified)
        {
            return new OtpDispatchResponse
            {
                Email = user.Email,
                Dispatched = false,
                Message = "This email is already verified. You can sign in directly."
            };
        }

        return await IssueOtpInternalAsync(user.Id, user.Email, user.FullName, "EmailVerification", enforceCooldown: true, ct);
    }

    public async Task<OtpDispatchResponse> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken ct = default)
    {
        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
            throw new ValidationException("Please enter a valid email address.");

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted && u.IsActive, ct);
        if (user == null)
        {
            return new OtpDispatchResponse
            {
                Email = email,
                Dispatched = false,
                ExpiresInMinutes = 10,
                Message = "If an active account exists for this email, a 6-digit password reset OTP has been sent."
            };
        }

        return await IssueOtpInternalAsync(user.Id, user.Email, user.FullName, "PasswordReset", enforceCooldown: true, ct);
    }

    public async Task<bool> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct = default)
    {
        var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 6)
            throw new ValidationException("New password must be at least 6 characters.");

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted && u.IsActive, ct)
                   ?? throw new NotFoundException("Account not found.");

        await ConsumeOtpInternalAsync(email, "PasswordReset", request.OtpCode, ct);

        FailedLogins.TryRemove(email, out _);
        user.PasswordHash = HashPassword(request.NewPassword);
        user.TokenVersion++;
        user.IsEmailVerified = true;
        user.EmailVerifiedAt ??= DateTime.UtcNow;
        user.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = user.Id,
            ActorEmail = user.Email,
            Action = "PASSWORD_RESET_OTP",
            TargetType = "User",
            TargetId = user.Id.ToString(),
            Details = $"Password reset completed via verified email OTP for {user.Email}."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<OtpDispatchResponse> IssuePurposeOtpAsync(Guid userId, string purpose, CancellationToken ct = default)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("User account not found.");

        return await IssueOtpInternalAsync(user.Id, user.Email, user.FullName, purpose, enforceCooldown: true, ct);
    }

    public async Task<bool> VerifyPurposeOtpAsync(Guid userId, string purpose, string otpCode, CancellationToken ct = default)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, ct)
                   ?? throw new NotFoundException("User account not found.");

        await ConsumeOtpInternalAsync(user.Email.ToLowerInvariant(), purpose, otpCode, ct);
        return true;
    }

    public Task SendCodeAsync(Guid userId, string email, string name, string purpose, string label, CancellationToken ct = default) =>
        IssueOtpInternalAsync(userId, email.Trim().ToLowerInvariant(), name, purpose, enforceCooldown: true, ct, label);

    public Task UseCodeAsync(string email, string purpose, string code, CancellationToken ct = default) =>
        ConsumeOtpInternalAsync(email.Trim().ToLowerInvariant(), purpose, code, ct);

    private async Task<OtpDispatchResponse> IssueOtpInternalAsync(
        Guid? userId,
        string email,
        string fullName,
        string purpose,
        bool enforceCooldown,
        CancellationToken ct,
        string? emailLabel = null)
    {
        var now = DateTime.UtcNow;
        var latest = await _context.EmailOtpRecords
            .Where(o => o.Email == email && o.Purpose == purpose && o.ConsumedAt == null && !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (enforceCooldown && latest != null && (now - latest.CreatedAt).TotalSeconds < 45)
        {
            var waitSec = Math.Max(1, 45 - (int)(now - latest.CreatedAt).TotalSeconds);
            throw new ValidationException($"Please wait {waitSec}s before requesting a new verification code.");
        }

        // Each code allows five guesses, so the number of codes has to be limited too. It also keeps one address
        // from using up the daily allowance of the free email plan.
        var hourAgo = now.AddHours(-1);
        if (await _context.EmailOtpRecords.CountAsync(o => o.Email == email && o.Purpose == purpose && o.CreatedAt > hourAgo, ct) >= MaxOtpsPerHour)
            throw new ValidationException("Too many codes were requested for this email. Please try again in an hour.");

        if (latest != null)
        {
            latest.ConsumedAt = now;
            latest.UpdatedAt = now;
        }

        var otpCode = RandomNumberGenerator.GetInt32(100000, 1_000_000).ToString();
        var record = new EmailOtpRecord
        {
            UserId = userId,
            Email = email,
            Purpose = purpose,
            OtpHash = HashOtp(email, purpose, otpCode),
            ExpiresAt = now.AddMinutes(10),
            AttemptCount = 0
        };
        _context.EmailOtpRecords.Add(record);
        await _context.SaveChangesAsync(ct);

        var label = emailLabel ?? purpose switch
        {
            "PasswordReset" => "Password Reset",
            "AgreementSign" => "Rental Agreement Digital Signature",
            _ => "Email Verification"
        };

        var sendRes = await _emailService.SendOtpEmailAsync(email, fullName, label, otpCode, ct);
        if (!sendRes.SentViaProvider && sendRes.DevOtpPreview == null)
        {
            // Nobody received this code, so free the email for an immediate retry instead of starting the cooldown.
            record.ConsumedAt = now;
            await _context.SaveChangesAsync(ct);
            throw new ValidationException("The verification email could not be sent right now. Please try again in a few minutes.");
        }

        return new OtpDispatchResponse
        {
            Email = email,
            Dispatched = true,
            ExpiresInMinutes = 10,
            Message = sendRes.SentViaProvider
                ? $"A 6-digit verification code was sent to {email}."
                : $"Verification code generated for {email}.",
            DevOtpPreview = sendRes.DevOtpPreview
        };
    }

    private async Task ConsumeOtpInternalAsync(string email, string purpose, string otpCode, CancellationToken ct)
    {
        var code = (otpCode ?? string.Empty).Trim();
        if (code.Length != 6 || !code.All(char.IsDigit))
            throw new ValidationException("Enter the 6-digit verification code.");

        var now = DateTime.UtcNow;
        var record = await _context.EmailOtpRecords
            .Where(o => o.Email == email && o.Purpose == purpose && o.ConsumedAt == null && !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (record == null || record.ExpiresAt < now)
            throw new ValidationException("Verification code expired or not found. Please request a new code.");

        if (record.AttemptCount >= 5)
            throw new ValidationException("Too many incorrect OTP attempts. Please request a new verification code.");

        var expectedHash = HashOtp(email, purpose, code);
        var actualBytes = Encoding.UTF8.GetBytes(expectedHash);
        var storedBytes = Encoding.UTF8.GetBytes(record.OtpHash);

        if (actualBytes.Length != storedBytes.Length || !CryptographicOperations.FixedTimeEquals(actualBytes, storedBytes))
        {
            record.AttemptCount++;
            record.UpdatedAt = now;
            await _context.SaveChangesAsync(ct);
            throw new ValidationException($"Invalid verification code ({Math.Max(0, 5 - record.AttemptCount)} attempt(s) remaining).");
        }

        record.ConsumedAt = now;
        record.UpdatedAt = now;
        await _context.SaveChangesAsync(ct);
    }

    private static string HashOtp(string email, string purpose, string code)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{email.ToLowerInvariant()}|{purpose}|{code}|STAYSPACE_OTP_2026"));
        return Convert.ToHexString(bytes).ToLowerInvariant();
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
        var email = request.Email.Trim().ToLowerInvariant();
        EnsureLoginAllowed(email);
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email && !u.IsDeleted, ct);

        if (user == null || user.Role != requiredRole || !VerifyPassword(request.Password, user.PasswordHash))
        {
            CountFailedLogin(email);
            throw new ValidationException(invalidMsg);
        }
        // The main administrator's second step is a code in their own mailbox; a code from the app still works instead.
        // Where no email account is set up, nothing changes, or nobody could get in.
        var canMail = _emailService.CanSend || string.Equals(_config?["Email:AllowSandboxOtpPreview"], "true", StringComparison.OrdinalIgnoreCase);
        var ownMailbox = canMail && requiredRole == UserRole.SuperAdmin && !DatabaseSeeder.IsSampleEmail(user.Email)
                         && !await _context.AdminMembers.AnyAsync(m => m.UserId == user.Id, ct);
        var askMailbox = ownMailbox && (user.TotpSecret == null || string.IsNullOrWhiteSpace(request.Code));
        if (user.TotpSecret != null && !askMailbox && !TwoFactor.Verify(user.TotpSecret, request.Code))
        {
            // Asking for the code is not a failed attempt, a wrong code is.
            if (string.IsNullOrWhiteSpace(request.Code)) throw new ValidationException("TWO_FACTOR_REQUIRED");
            CountFailedLogin(email);
            throw new ValidationException("The code from your authenticator app is not right.");
        }
        FailedLogins.TryRemove(email, out _);

        if (!user.IsActive)
            throw new ValidationException(inactiveMsg);

        if (askMailbox) await AskAdminMailboxAsync(user, request.EmailCode, ct);
        if (requiredRole == UserRole.SuperAdmin) await AskMainAdminAsync(user, request.OwnerCode, ct);
        if (requiredRole == UserRole.Police) await AskOfficerAsync(user, request.EmailCode, ct);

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

    /// <summary>A police officer proves with a code that the mailbox of the account is theirs.</summary>
    private async Task AskOfficerAsync(ApplicationUser user, string? emailCode, CancellationToken ct)
    {
        const string purpose = "PoliceSignIn";
        // These addresses come from the source code. Nobody may be written to there.
        if (DatabaseSeeder.IsSampleEmail(user.Email))
            throw new ValidationException("This officer account has no working email. Ask the administrator to set one.");
        if (!string.IsNullOrWhiteSpace(emailCode))
        {
            await UseCodeAsync(user.Email, purpose, emailCode, ct);
            return;
        }
        await SendOnceAsync(user.Id, user.Email.ToLowerInvariant(), user.FullName, purpose, "Police sign-in", ct);
        throw new ValidationException("EMAIL_CODE_REQUIRED");
    }

    private async Task AskAdminMailboxAsync(ApplicationUser user, string? emailCode, CancellationToken ct)
    {
        const string purpose = "AdminSignIn";
        if (!string.IsNullOrWhiteSpace(emailCode))
        {
            await UseCodeAsync(user.Email, purpose, emailCode, ct);
            return;
        }
        try
        {
            await SendOnceAsync(user.Id, user.Email.ToLowerInvariant(), user.FullName, purpose, "Admin sign-in", ct);
        }
        catch (ValidationException) when (user.TotpSecret != null)
        {
            // No email today must not lock out an administrator who has the app.
            throw new ValidationException("TWO_FACTOR_REQUIRED");
        }
        throw new ValidationException("EMAIL_CODE_REQUIRED");
    }

    /// <summary>Pressing the button twice must not cancel the code that is already on its way.</summary>
    private async Task SendOnceAsync(Guid userId, string to, string name, string purpose, string label, CancellationToken ct)
    {
        var recent = DateTime.UtcNow.AddSeconds(-45);
        if (!await _context.EmailOtpRecords.AnyAsync(o => o.Email == to && o.Purpose == purpose && o.ConsumedAt == null && o.CreatedAt > recent, ct))
            await SendCodeAsync(userId, to, name, purpose, label, ct);
    }

    /// <summary>An added administrator gets in only with a code that was emailed to the main administrator.</summary>
    private async Task AskMainAdminAsync(ApplicationUser user, string? ownerCode, CancellationToken ct)
    {
        var member = await _context.AdminMembers.FirstOrDefaultAsync(m => m.UserId == user.Id, ct);
        if (member == null) return;

        var mains = await _context.Users.AsNoTracking()
            .Where(u => u.Role == UserRole.SuperAdmin && u.IsActive && !u.IsDeleted && !_context.AdminMembers.Any(m => m.UserId == u.Id))
            .OrderBy(u => u.CreatedAt).ToListAsync(ct);
        var main = mains.FirstOrDefault(u => u.Id == member.AddedById) ?? mains.FirstOrDefault()
                   ?? throw new ValidationException("There is no main administrator to approve this sign-in.");
        var purpose = $"Admin-{user.Id:N}";
        var to = main.Email.ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(ownerCode))
        {
            await SendOnceAsync(main.Id, to, main.FullName, purpose, $"Admin sign-in of {user.FullName} ({user.Email})", ct);
            throw new ValidationException("OWNER_CODE_REQUIRED");
        }

        await UseCodeAsync(to, purpose, ownerCode, ct);
        member.LastApprovedAt = DateTime.UtcNow;
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = user.Id, ActorEmail = user.Email, Action = "ADMIN_SIGN_IN_APPROVED", TargetType = "User", TargetId = user.Id.ToString(),
            Details = $"Signed in with the code sent to {main.Email}."
        });
        await _context.SaveChangesAsync(ct);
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
