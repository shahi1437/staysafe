using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Extensions;

/// <summary>
/// Writes a line for every answer that signs somebody in. With Failures also for refused attempts.
/// A problem with the list never stops a sign-in.
/// </summary>
[AttributeUsage(AttributeTargets.Class)]
public sealed class RecordSignInAttribute : Attribute, IAsyncActionFilter
{
    public bool Failures { get; set; }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var done = await next();
        var auth = (done.Result as ObjectResult)?.Value switch
        {
            ApiResponse<AuthResponse> { IsSuccess: true } wrapped => wrapped.Data,
            AuthResponse plain => plain,
            _ => null
        };
        var signedIn = !string.IsNullOrEmpty(auth?.Token) && auth.User != null;
        // Asking for a further code is a step of the sign-in, not a failure.
        var typed = context.ActionArguments.Values.OfType<LoginRequest>().FirstOrDefault()?.Email;
        var refused = Failures && typed != null && done.Exception is ValidationException e && e.Message is not ("TWO_FACTOR_REQUIRED" or "OWNER_CODE_REQUIRED" or "EMAIL_CODE_REQUIRED");
        if (!signedIn && !refused) return;

        var http = context.HttpContext;
        try
        {
            // Its own scope: the action's database session may hold unsaved changes after an error.
            await using var scope = http.RequestServices.GetRequiredService<IServiceScopeFactory>().CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<SignInLog>().AddAsync(
                signedIn ? auth!.User : null,
                typed,
                http.Request.Headers.UserAgent.ToString(),
                http.Request.Headers["X-Forwarded-For"].FirstOrDefault()?.Split(',')[0].Trim() ?? http.Connection.RemoteIpAddress?.ToString());
        }
        catch (Exception ex)
        {
            http.RequestServices.GetRequiredService<ILogger<RecordSignInAttribute>>().LogWarning(ex, "A sign-in could not be written to the list.");
        }
    }
}
