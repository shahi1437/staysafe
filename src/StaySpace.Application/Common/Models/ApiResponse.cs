namespace StaySpace.Application.Common.Models;

public class ApiResponse<T>
{
    public bool IsSuccess { get; set; } = true;
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public List<string> Errors { get; set; } = new();

    public static ApiResponse<T> Success(T data, string message = "Request processed successfully.") =>
        new() { IsSuccess = true, Data = data, Message = message };

    public static ApiResponse<T> Failure(string error, string message = "An error occurred.") =>
        new() { IsSuccess = false, Message = message, Errors = new List<string> { error } };

    public static ApiResponse<T> Failure(List<string> errors, string message = "Validation errors occurred.") =>
        new() { IsSuccess = false, Message = message, Errors = errors };
}

