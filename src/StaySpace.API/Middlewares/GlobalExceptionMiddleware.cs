using System.Net;
using System.Text.Json;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Models;

namespace StaySpace.API.Middlewares;

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;
    private readonly IHostEnvironment _env;

    public GlobalExceptionMiddleware(
        RequestDelegate next,
        ILogger<GlobalExceptionMiddleware> logger,
        IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            // A refused form is normal use; only real faults belong in the error log and in Sentry.
            if (ex is ValidationException or NotFoundException or UnauthorizedAccessException)
                _logger.LogInformation("Request refused: {Message}", ex.Message);
            else
                _logger.LogError(ex, "An unhandled exception occurred: {Message}", ex.Message);
            await HandleExceptionAsync(context, ex, _env.IsDevelopment());
        }
    }

    private static readonly JsonSerializerOptions CamelJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static Task HandleExceptionAsync(HttpContext context, Exception exception, bool includeDetails)
    {
        context.Response.ContentType = "application/json";

        var response = exception switch
        {
            ValidationException valEx => new ApiResponse<object>
            {
                IsSuccess = false,
                Message = valEx.Errors.FirstOrDefault() ?? "Validation failed.",
                Errors = valEx.Errors
            },
            NotFoundException nfEx => new ApiResponse<object>
            {
                IsSuccess = false,
                Message = nfEx.Message,
                Errors = new List<string> { nfEx.Message }
            },
            UnauthorizedAccessException uaEx => new ApiResponse<object>
            {
                IsSuccess = false,
                Message = string.IsNullOrWhiteSpace(uaEx.Message) ? "Unauthorized access." : uaEx.Message,
                Errors = new List<string> { string.IsNullOrWhiteSpace(uaEx.Message) ? "Unauthorized access." : uaEx.Message }
            },
            _ => new ApiResponse<object>
            {
                IsSuccess = false,
                Message = "An internal server error occurred.",
                Errors = includeDetails
                    ? new List<string> { exception.Message }
                    : new List<string> { "An internal server error occurred." }
            }
        };

        context.Response.StatusCode = exception switch
        {
            ValidationException => (int)HttpStatusCode.BadRequest,
            NotFoundException => (int)HttpStatusCode.NotFound,
            UnauthorizedAccessException => (int)HttpStatusCode.Unauthorized,
            _ => (int)HttpStatusCode.InternalServerError
        };

        return context.Response.WriteAsync(JsonSerializer.Serialize(response, CamelJsonOptions));
    }
}

