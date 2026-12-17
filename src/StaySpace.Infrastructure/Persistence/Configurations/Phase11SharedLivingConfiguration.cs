using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Community;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase11SharedLivingConfiguration :
    IEntityTypeConfiguration<HomeGroup>,
    IEntityTypeConfiguration<HomeGroupMember>,
    IEntityTypeConfiguration<SeatSwap>,
    IEntityTypeConfiguration<SeatSwapRequest>,
    IEntityTypeConfiguration<VisitBuddyRequest>,
    IEntityTypeConfiguration<TenantCard>,
    IEntityTypeConfiguration<HomeReality>,
    IEntityTypeConfiguration<HandoverPhoto>,
    IEntityTypeConfiguration<MeterReading>,
    IEntityTypeConfiguration<MessDuty>
{
    public void Configure(EntityTypeBuilder<HomeGroup> builder)
    {
        builder.ToTable("HomeGroups");
        builder.Property(x => x.Title).HasMaxLength(120);
        builder.Property(x => x.Area).HasMaxLength(120);
        builder.Property(x => x.City).HasMaxLength(80);
        builder.Property(x => x.ForWhom).HasMaxLength(10);
        builder.Property(x => x.MaxShare).HasPrecision(18, 2);
        builder.Property(x => x.MoveInMonth).HasMaxLength(10);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => new { x.Status, x.CreatedAt });
    }

    public void Configure(EntityTypeBuilder<HomeGroupMember> builder)
    {
        builder.ToTable("HomeGroupMembers");
        builder.HasIndex(x => new { x.GroupId, x.UserId }).IsUnique();
        builder.HasIndex(x => x.UserId);
    }

    public void Configure(EntityTypeBuilder<SeatSwap> builder)
    {
        builder.ToTable("SeatSwaps");
        builder.Property(x => x.WantArea).HasMaxLength(120);
        builder.Property(x => x.Note).HasMaxLength(300);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => x.UserId);
        builder.HasIndex(x => new { x.Status, x.CreatedAt });
    }

    public void Configure(EntityTypeBuilder<SeatSwapRequest> builder)
    {
        builder.ToTable("SeatSwapRequests");
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => new { x.FromSwapId, x.ToSwapId }).IsUnique();
        builder.HasIndex(x => x.ToSwapId);
    }

    public void Configure(EntityTypeBuilder<VisitBuddyRequest> builder)
    {
        builder.ToTable("VisitBuddyRequests");
        builder.Property(x => x.Reward).HasPrecision(18, 2);
        builder.Property(x => x.Note).HasMaxLength(300);
        builder.Property(x => x.VideoUrl).HasMaxLength(500);
        builder.Property(x => x.Report).HasMaxLength(1000);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => x.UserId);
        builder.HasIndex(x => x.BuddyId);
        builder.HasIndex(x => new { x.Status, x.CreatedAt });
    }

    public void Configure(EntityTypeBuilder<TenantCard> builder)
    {
        builder.ToTable("TenantCards");
        builder.Property(x => x.Token).HasMaxLength(64);
        builder.HasIndex(x => x.UserId).IsUnique();
        builder.HasIndex(x => x.Token).IsUnique();
    }

    public void Configure(EntityTypeBuilder<HomeReality> builder)
    {
        builder.ToTable("HomeRealities");
        builder.HasIndex(x => new { x.PropertyId, x.UserId }).IsUnique();
    }

    public void Configure(EntityTypeBuilder<HandoverPhoto> builder)
    {
        builder.ToTable("HandoverPhotos");
        builder.Property(x => x.Stage).HasMaxLength(10);
        builder.Property(x => x.Room).HasMaxLength(80);
        builder.Property(x => x.Url).HasMaxLength(500);
        builder.HasIndex(x => new { x.PropertyId, x.TenantId });
    }

    public void Configure(EntityTypeBuilder<MeterReading> builder)
    {
        builder.ToTable("MeterReadings");
        builder.Property(x => x.Month).HasMaxLength(10);
        builder.Property(x => x.Previous).HasPrecision(18, 2);
        builder.Property(x => x.Current).HasPrecision(18, 2);
        builder.Property(x => x.UnitPrice).HasPrecision(18, 2);
        builder.HasIndex(x => new { x.PropertyId, x.TenantId, x.Month }).IsUnique();
    }

    public void Configure(EntityTypeBuilder<MessDuty> builder)
    {
        builder.ToTable("MessDuties");
        builder.Property(x => x.Day).HasMaxLength(10);
        builder.HasIndex(x => new { x.MessId, x.Day }).IsUnique();
    }
}
