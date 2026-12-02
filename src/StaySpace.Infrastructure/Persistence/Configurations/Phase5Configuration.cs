using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Discovery;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase5Configuration :
    IEntityTypeConfiguration<Favorite>,
    IEntityTypeConfiguration<PropertyReview>,
    IEntityTypeConfiguration<Notification>,
    IEntityTypeConfiguration<NotificationPreference>,
    IEntityTypeConfiguration<SavedSearch>
{
    public void Configure(EntityTypeBuilder<Favorite> builder)
    {
        builder.ToTable("Favorites");
        builder.HasKey(f => f.Id);

        builder.HasIndex(f => new { f.UserId, f.PropertyId }).IsUnique();

        builder.HasOne(f => f.User)
               .WithMany()
               .HasForeignKey(f => f.UserId)
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(f => f.Property)
               .WithMany()
               .HasForeignKey(f => f.PropertyId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<PropertyReview> builder)
    {
        builder.ToTable("PropertyReviews");
        builder.HasKey(r => r.Id);

        builder.Property(r => r.Comment).HasMaxLength(1000);
        builder.HasIndex(r => new { r.PropertyId, r.ReviewerId }).IsUnique();

        builder.HasOne(r => r.Property)
               .WithMany()
               .HasForeignKey(r => r.PropertyId)
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(r => r.Reviewer)
               .WithMany()
               .HasForeignKey(r => r.ReviewerId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("Notifications");
        builder.HasKey(n => n.Id);

        builder.Property(n => n.Title).IsRequired().HasMaxLength(160);
        builder.Property(n => n.Message).IsRequired().HasMaxLength(500);
        builder.Property(n => n.Category).HasMaxLength(40);
        builder.Property(n => n.TargetUrl).HasMaxLength(200);

        builder.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });

        builder.HasOne(n => n.User)
               .WithMany()
               .HasForeignKey(n => n.UserId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<NotificationPreference> builder)
    {
        builder.ToTable("NotificationPreferences");
        builder.HasKey(p => p.Id);

        builder.HasIndex(p => p.UserId).IsUnique();

        builder.HasOne(p => p.User)
               .WithMany()
               .HasForeignKey(p => p.UserId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<SavedSearch> builder)
    {
        builder.ToTable("SavedSearches");
        builder.HasKey(s => s.Id);

        builder.Property(s => s.Label).IsRequired().HasMaxLength(120);
        builder.Property(s => s.City).HasMaxLength(80);
        builder.Property(s => s.Area).HasMaxLength(80);
        builder.Property(s => s.MaxRent).HasPrecision(18, 2);

        builder.HasIndex(s => s.UserId);

        builder.HasOne(s => s.User)
               .WithMany()
               .HasForeignKey(s => s.UserId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}
