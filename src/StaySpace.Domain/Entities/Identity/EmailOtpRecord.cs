using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Identity;

public class EmailOtpRecord : BaseEntity
{
    public Guid? UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    // Purpose: EmailVerification | PasswordReset | AgreementSign
    public string Purpose { get; set; } = "EmailVerification";
    public string OtpHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public int AttemptCount { get; set; }
    public DateTime? ConsumedAt { get; set; }
}
