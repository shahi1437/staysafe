using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.ToTable("Rooms");
        builder.HasKey(r => r.Id);

        builder.Property(r => r.RoomNumber).IsRequired().HasMaxLength(50);
        builder.Property(r => r.BaseRent).HasPrecision(18, 2);

        builder.HasIndex(r => new { r.PropertyId, r.RoomNumber });

        builder.HasOne(r => r.Property)
               .WithMany(p => p.Rooms)
               .HasForeignKey(r => r.PropertyId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}

