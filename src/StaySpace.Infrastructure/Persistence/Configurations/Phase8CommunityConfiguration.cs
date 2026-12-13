using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Community;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase8CommunityConfiguration :
    IEntityTypeConfiguration<RoommateProfile>,
    IEntityTypeConfiguration<RoommateRequest>,
    IEntityTypeConfiguration<NeighborhoodQuestion>,
    IEntityTypeConfiguration<NeighborhoodAnswer>,
    IEntityTypeConfiguration<VisitSlot>,
    IEntityTypeConfiguration<PushSubscriptionRecord>,
    IEntityTypeConfiguration<GeoCacheEntry>,
    IEntityTypeConfiguration<ImageFingerprint>
{
    public void Configure(EntityTypeBuilder<RoommateProfile> builder)
    {
        builder.ToTable("RoommateProfiles");
        builder.Property(x => x.Gender).HasMaxLength(10);
        builder.Property(x => x.PreferredArea).HasMaxLength(120);
        builder.Property(x => x.MaxBudget).HasPrecision(18, 2);
        builder.Property(x => x.Bio).HasMaxLength(400);
        builder.HasIndex(x => x.UserId).IsUnique();
    }

    public void Configure(EntityTypeBuilder<RoommateRequest> builder)
    {
        builder.ToTable("RoommateRequests");
        builder.Property(x => x.Message).HasMaxLength(300);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => new { x.FromUserId, x.ToUserId }).IsUnique();
        builder.HasIndex(x => x.ToUserId);
    }

    public void Configure(EntityTypeBuilder<NeighborhoodQuestion> builder)
    {
        builder.ToTable("NeighborhoodQuestions");
        builder.Property(x => x.Area).HasMaxLength(120);
        builder.Property(x => x.City).HasMaxLength(80);
        builder.Property(x => x.Body).HasMaxLength(500);
        builder.HasIndex(x => x.CreatedAt);
    }

    public void Configure(EntityTypeBuilder<NeighborhoodAnswer> builder)
    {
        builder.ToTable("NeighborhoodAnswers");
        builder.Property(x => x.Body).HasMaxLength(1000);
        builder.HasIndex(x => x.QuestionId);
    }

    public void Configure(EntityTypeBuilder<VisitSlot> builder)
    {
        builder.ToTable("VisitSlots");
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => new { x.PropertyId, x.StartsAt });
        builder.HasIndex(x => x.OwnerId);
        builder.HasIndex(x => x.BookedByUserId);
    }

    public void Configure(EntityTypeBuilder<PushSubscriptionRecord> builder)
    {
        builder.ToTable("PushSubscriptions");
        builder.Property(x => x.Endpoint).HasMaxLength(1000);
        builder.Property(x => x.P256dh).HasMaxLength(200);
        builder.Property(x => x.Auth).HasMaxLength(100);
        builder.HasIndex(x => x.Endpoint).IsUnique();
        builder.HasIndex(x => x.UserId);
    }

    public void Configure(EntityTypeBuilder<GeoCacheEntry> builder)
    {
        builder.ToTable("GeoCacheEntries");
        builder.Property(x => x.CacheKey).HasMaxLength(200);
        builder.Property(x => x.Value).HasMaxLength(4000);
        builder.HasIndex(x => x.CacheKey).IsUnique();
    }

    public void Configure(EntityTypeBuilder<ImageFingerprint> builder)
    {
        builder.ToTable("ImageFingerprints");
        builder.Property(x => x.ImageUrl).HasMaxLength(500);
        builder.HasIndex(x => x.ImageUrl).IsUnique();
    }
}
