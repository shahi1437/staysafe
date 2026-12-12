using StaySpace.Application.Features.Auth.DTOs;

namespace StaySpace.Application.Features.Auth.Services;

public interface IAuthService
{
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default);
    Task<AuthResponse> VerifyEmailOtpAsync(VerifyEmailOtpRequest request, CancellationToken ct = default);
    Task<OtpDispatchResponse> ResendEmailOtpAsync(ResendEmailOtpRequest request, CancellationToken ct = default);
    Task<OtpDispatchResponse> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken ct = default);
    Task<bool> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct = default);
    Task<OtpDispatchResponse> IssuePurposeOtpAsync(Guid userId, string purpose, CancellationToken ct = default);
    Task<bool> VerifyPurposeOtpAsync(Guid userId, string purpose, string otpCode, CancellationToken ct = default);
    Task<AuthResponse> AdminLoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<AuthResponse> PoliceLoginAsync(LoginRequest request, CancellationToken ct = default);
}

