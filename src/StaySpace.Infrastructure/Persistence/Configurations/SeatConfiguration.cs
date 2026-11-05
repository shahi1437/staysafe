using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class SeatConfiguration : IEntityTypeConfiguration<Seat>
{
    public void Configure(EntityTypeBuilder<Seat> builder)
    {
        builder.ToTable("Seats");
        builder.HasKey(s => s.Id);

        builder.Property(s => s.SeatLabel).IsRequired().HasMaxLength(50);
        builder.Property(s => s.SeatRent).HasPrecision(18, 2);

        // Composite index for fast live vacancy queries
        builder.HasIndex(s => new { s.RoomId, s.Status });

        builder.HasOne(s => s.Room)
               .WithMany(r => r.Seats)
               .HasForeignKey(s => s.RoomId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}

