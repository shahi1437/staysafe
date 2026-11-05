namespace StaySpace.Application.Features.Billing.DTOs;

public class RecordCashPaymentDto
{
    public Guid InvoiceId { get; set; }
    public decimal Amount { get; set; }
    public string? Notes { get; set; }
}

