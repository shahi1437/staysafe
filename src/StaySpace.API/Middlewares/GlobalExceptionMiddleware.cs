using System.Data.Common;
using System.Net;
using System.Text.Json;
using Npgsql;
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
            var dbEx = FindDatabaseException(ex);
            if (dbEx is PostgresException pgEx)
            {
                _logger.LogError(
                    "Database request failed (TraceId={TraceId}, SqlState={SqlState}, Severity={Severity}).",
                    context.TraceIdentifier,
                    pgEx.SqlState,
                    pgEx.Severity);
            }
            else if (dbEx != null)
            {
                _logger.LogError(
                    "Database connectivity error (TraceId={TraceId}, ExceptionType={ExceptionType}).",
                    context.TraceIdentifier,
                    dbEx.GetType().Name);
            }
            else
            {
                _logger.LogError(ex, "An unhandled exception occurred (TraceId={TraceId}): {Message}", context.TraceIdentifier, ex.Message);
            }

            await HandleExceptionAsync(context, ex, _env.IsDevelopment());
        }
    }

    private static readonly JsonSerializerOptions CamelJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static Exception? FindDatabaseException(Exception ex)
    {
        for (Exception? current = ex; current != null; current = current.InnerException)
        {
            if (current is PostgresException or NpgsqlException or DbException)
                return current;
        }
        return null;
    }

    public static (int StatusCode, ApiResponse<object> Payload) BuildErrorResponse(Exception exception, bool includeDetails)
    {
        if (FindDatabaseException(exception) != null)
        {
            const string safeDbMessage = "The service is temporarily unable to process your request due to a database service issue. Please try again later.";
            return (
                (int)HttpStatusCode.ServiceUnavailable,
                new ApiResponse<object>
                {
                    IsSuccess = false,
                    Message = safeDbMessage,
                    Errors = new List<string> { safeDbMessage }
                });
        }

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

        var statusCode = exception switch
        {
            ValidationException => (int)HttpStatusCode.BadRequest,
            NotFoundException => (int)HttpStatusCode.NotFound,
            UnauthorizedAccessException => (int)HttpStatusCode.Unauthorized,
            _ => (int)HttpStatusCode.InternalServerError
        };

        return (statusCode, response);
    }

    private static Task HandleExceptionAsync(HttpContext context, Exception exception, bool includeDetails)
    {
        context.Response.ContentType = "application/json";
        var (statusCode, response) = BuildErrorResponse(exception, includeDetails);
        context.Response.StatusCode = statusCode;
        return context.Response.WriteAsync(JsonSerializer.Serialize(response, CamelJsonOptions));
    }
}

