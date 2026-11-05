using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class PropertyConfiguration : IEntityTypeConfiguration<Property>
{
    public void Configure(EntityTypeBuilder<Property> builder)
    {
        builder.ToTable("Properties");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.Title).IsRequired().HasMaxLength(200);
        builder.Property(p => p.Address).IsRequired().HasMaxLength(300);
        builder.Property(p => p.Area).IsRequired().HasMaxLength(100);
        builder.Property(p => p.City).IsRequired().HasMaxLength(50);
        builder.Property(p => p.BaseRent).HasPrecision(18, 2);

        // Composite Index for high-speed faceted search queries
        builder.HasIndex(p => new { p.PropertyType, p.GenderTarget, p.IsApproved, p.IsActive });
        builder.HasIndex(p => p.Area);
        builder.HasIndex(p => p.City);

        builder.HasOne(p => p.Owner)
               .WithMany(u => u.OwnedProperties)
               .HasForeignKey(p => p.OwnerId)
               .OnDelete(DeleteBehavior.Restrict);
    }
}

