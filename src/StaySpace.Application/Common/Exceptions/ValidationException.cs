namespace StaySpace.Application.Common.Exceptions;

public class ValidationException : Exception
{
    public List<string> Errors { get; }

    public ValidationException(string error) : base(error)
    {
        Errors = new List<string> { error };
    }

    public ValidationException(List<string> errors) : base("One or more validation failures occurred.")
    {
        Errors = errors;
    }
}

