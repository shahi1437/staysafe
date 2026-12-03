using StaySpace.Application.Features.Auth.DTOs;

namespace StaySpace.Application.Features.Auth.Services;

public interface IAuthService
{
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default);
    Task<AuthResponse> AdminLoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<AuthResponse> PoliceLoginAsync(LoginRequest request, CancellationToken ct = default);
}

