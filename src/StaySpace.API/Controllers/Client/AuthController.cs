using StaySpace.API.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[AllowAnonymous]
[EnableRateLimiting("auth")]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
[RecordSignIn]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("login")]
    [SwaggerOperation(Summary = "Sign in to seeker, tenant, or owner account")]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var response = await _authService.LoginAsync(request, ct);
        if (response.User.Role is UserRole.SuperAdmin or UserRole.Police)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<object>.Failure("Administrative and Police verification accounts must sign in through the Admin & Verification Console."));
        }
        return Ok(ApiResponse<AuthResponse>.Success(response, "Login successful."));
    }

    [HttpGet("demo")]
    [SwaggerOperation(Summary = "Whether one-click demo login is offered")]
    public IActionResult DemoAvailable([FromServices] DemoAccountService demo) =>
        Ok(ApiResponse<bool>.Success(demo.IsEnabled));

    [HttpPost("demo/{role}")]
    [EnableRateLimiting("demo")]
    [SwaggerOperation(Summary = "One-click sign in to the shared Seeker, Tenant or Owner demo account")]
    public async Task<IActionResult> DemoLogin(UserRole role, [FromServices] DemoAccountService demo, CancellationToken ct) =>
        Ok(ApiResponse<AuthResponse>.Success(await demo.SignInAsync(role, ct), "Demo login successful."));

    [HttpPost("register")]
    [SwaggerOperation(Summary = "Register as a seeker or property owner with fake-email guard & OTP verification")]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var response = await _authService.RegisterAsync(request, ct);
        var msg = response.RequiresEmailVerification
            ? (response.VerificationHint ?? "Account created! Please verify the 6-digit code sent to your email.")
            : "Account registered successfully.";
        return Ok(ApiResponse<AuthResponse>.Success(response, msg));
    }

    [HttpPost("verify-email-otp")]
    [SwaggerOperation(Summary = "Verify newly registered email via 6-digit OTP and sign in")]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> VerifyEmailOtp([FromBody] VerifyEmailOtpRequest request, CancellationToken ct)
    {
        var response = await _authService.VerifyEmailOtpAsync(request, ct);
        return Ok(ApiResponse<AuthResponse>.Success(response, "Email verified successfully! Signed in."));
    }

    [HttpPost("resend-email-otp")]
    [SwaggerOperation(Summary = "Resend 6-digit email verification code (45s cooldown)")]
    [ProducesResponseType(typeof(ApiResponse<OtpDispatchResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ResendEmailOtp([FromBody] ResendEmailOtpRequest request, CancellationToken ct)
    {
        var res = await _authService.ResendEmailOtpAsync(request, ct);
        return Ok(ApiResponse<OtpDispatchResponse>.Success(res, res.Message));
    }

    [HttpPost("forgot-password")]
    [SwaggerOperation(Summary = "Send a 6-digit OTP to reset forgotten password")]
    [ProducesResponseType(typeof(ApiResponse<OtpDispatchResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
    {
        var res = await _authService.ForgotPasswordAsync(request, ct);
        return Ok(ApiResponse<OtpDispatchResponse>.Success(res, res.Message));
    }

    [HttpPost("reset-password")]
    [SwaggerOperation(Summary = "Verify password reset OTP and set a new password")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        await _authService.ResetPasswordAsync(request, ct);
        return Ok(ApiResponse<bool>.Success(true, "Password reset successfully! You can now sign in."));
    }
}

