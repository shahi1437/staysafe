using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Safety;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class PropertySafetyProfileConfiguration : IEntityTypeConfiguration<PropertySafetyProfile>
{
    public void Configure(EntityTypeBuilder<PropertySafetyProfile> builder)
    {
        builder.ToTable("PropertySafetyProfiles");
        builder.HasKey(x => x.Id);

        builder.HasIndex(x => x.PropertyId).IsUnique();
        builder.HasIndex(x => new { x.IsAdminVerified, x.SafetyScore });

        builder.Property(x => x.CurfewInfo).HasMaxLength(200);
        builder.Property(x => x.SafetyNotes).HasMaxLength(500);
        builder.Property(x => x.VerificationStatus).IsRequired().HasMaxLength(30).HasDefaultValue("Draft");
        builder.Property(x => x.AdminNote).HasMaxLength(500);

        builder.HasOne(x => x.Property)
            .WithOne()
            .HasForeignKey<PropertySafetyProfile>(x => x.PropertyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class EmergencyContactConfiguration : IEntityTypeConfiguration<EmergencyContact>
{
    public void Configure(EntityTypeBuilder<EmergencyContact> builder)
    {
        builder.ToTable("EmergencyContacts");
        builder.HasKey(x => x.Id);

        builder.HasIndex(x => x.UserId);

        builder.Property(x => x.FullName).IsRequired().HasMaxLength(120);
        builder.Property(x => x.Relationship).IsRequired().HasMaxLength(60);
        builder.Property(x => x.Phone).IsRequired().HasMaxLength(30);
        builder.Property(x => x.Email).HasMaxLength(150);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class SafetyCheckInConfiguration : IEntityTypeConfiguration<SafetyCheckIn>
{
    public void Configure(EntityTypeBuilder<SafetyCheckIn> builder)
    {
        builder.ToTable("SafetyCheckIns");
        builder.HasKey(x => x.Id);

        builder.HasIndex(x => x.ShareTokenHash).IsUnique();
        builder.HasIndex(x => new { x.Status, x.ExpectedCheckInAt });
        builder.HasIndex(x => new { x.UserId, x.CreatedAt });

        builder.Property(x => x.VisitTitle).IsRequired().HasMaxLength(160);
        builder.Property(x => x.ShareTokenHash).IsRequired().HasMaxLength(128);
        builder.Property(x => x.Status).IsRequired().HasMaxLength(30).HasDefaultValue("Active");
        builder.Property(x => x.SosNote).HasMaxLength(500);
        builder.Property(x => x.NotificationDeliverySummary).HasMaxLength(1000);
        builder.Property(x => x.ResolutionNote).HasMaxLength(500);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Property)
            .WithMany()
            .HasForeignKey(x => x.PropertyId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
