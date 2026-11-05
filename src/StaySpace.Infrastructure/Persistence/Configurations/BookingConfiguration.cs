using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Bookings;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.ToTable("Bookings");
        builder.HasKey(b => b.Id);

        builder.Property(b => b.BookingFee).HasPrecision(18, 2);
        builder.Property(b => b.MonthlyRent).HasPrecision(18, 2);

        builder.HasIndex(b => new { b.PropertyId, b.Status });
        builder.HasIndex(b => new { b.SeekerId, b.Status });

        builder.HasOne(b => b.Seeker)
               .WithMany(u => u.Bookings)
               .HasForeignKey(b => b.SeekerId)
               .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Agreement)
               .WithOne(a => a.Booking)
               .HasForeignKey<RentalAgreement>(a => a.BookingId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}

