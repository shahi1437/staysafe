using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Bookings;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class VacateNoticeConfiguration : IEntityTypeConfiguration<VacateNotice>
{
    public void Configure(EntityTypeBuilder<VacateNotice> builder)
    {
        builder.ToTable("VacateNotices");
        builder.HasKey(v => v.Id);

        builder.Property(v => v.RoomNumber).HasMaxLength(40);
        builder.Property(v => v.SeatLabel).HasMaxLength(60);
        builder.Property(v => v.MonthlyRent).HasPrecision(18, 2);
        builder.Property(v => v.Reason).IsRequired().HasMaxLength(50);
        builder.Property(v => v.Comments).HasMaxLength(1000);
        builder.Property(v => v.ForwardingPhone).HasMaxLength(30);
        builder.Property(v => v.Status).IsRequired().HasMaxLength(30);
        builder.Property(v => v.OwnerNote).HasMaxLength(500);
        builder.Property(v => v.AdminNote).HasMaxLength(500);

        builder.HasIndex(v => new { v.TenantId, v.Status });
        builder.HasIndex(v => new { v.OwnerId, v.Status });
        builder.HasIndex(v => new { v.PropertyId, v.Status });
        builder.HasIndex(v => v.RequestedMoveOutDate);

        builder.HasOne(v => v.Tenant)
               .WithMany()
               .HasForeignKey(v => v.TenantId)
               .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(v => v.Owner)
               .WithMany()
               .HasForeignKey(v => v.OwnerId)
               .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(v => v.Property)
               .WithMany()
               .HasForeignKey(v => v.PropertyId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}
