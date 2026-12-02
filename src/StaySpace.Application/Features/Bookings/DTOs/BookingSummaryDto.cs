using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Bookings.DTOs;

public class BookingSummaryDto
{
    public Guid Id { get; set; }
    public Guid SeekerId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
    public string ApplicantPhone { get; set; } = string.Empty;
    public string ApplicantEmail { get; set; } = string.Empty;

    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }

    public Guid? RoomId { get; set; }
    public string? RoomNumber { get; set; }
    public Guid? SeatId { get; set; }
    public string? SeatLabel { get; set; }

    public DateTime MoveInDate { get; set; }
    public BookingStatus Status { get; set; }
    public decimal BookingFee { get; set; }
    public bool IsDepositPaid { get; set; }
    public string? DepositTransactionId { get; set; }
    public decimal MonthlyRent { get; set; }
    public DateTime CreatedAt { get; set; }
}
