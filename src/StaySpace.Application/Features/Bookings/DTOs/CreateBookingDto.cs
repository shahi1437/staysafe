namespace StaySpace.Application.Features.Bookings.DTOs;

public class CreateBookingDto
{
    public Guid PropertyId { get; set; }
    public Guid? RoomId { get; set; }
    public Guid? SeatId { get; set; }
    public DateTime MoveInDate { get; set; }
    public string? Notes { get; set; }
}

