using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Finances;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class PaymentSessionConfiguration : IEntityTypeConfiguration<PaymentSession>
{
    public void Configure(EntityTypeBuilder<PaymentSession> builder)
    {
        builder.ToTable("PaymentSessions");
        builder.HasKey(s => s.Id);

        builder.Property(s => s.OrderId).HasMaxLength(80).IsRequired();
        builder.Property(s => s.SessionToken).HasMaxLength(120).IsRequired();
        builder.Property(s => s.Purpose).HasMaxLength(40).IsRequired();
        builder.Property(s => s.Currency).HasMaxLength(10).IsRequired();
        builder.Property(s => s.Status).HasMaxLength(30).IsRequired();
        builder.Property(s => s.ExpectedAmount).HasPrecision(18, 2);

        builder.HasIndex(s => s.OrderId).IsUnique();
        builder.HasIndex(s => s.SessionToken).IsUnique();
        builder.HasIndex(s => new { s.Purpose, s.ReferenceId, s.Status });
    }
}
