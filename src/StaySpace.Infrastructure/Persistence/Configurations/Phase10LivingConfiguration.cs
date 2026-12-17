using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Community;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase10LivingConfiguration :
    IEntityTypeConfiguration<HomeRequest>,
    IEntityTypeConfiguration<HomeOffer>,
    IEntityTypeConfiguration<VacancyWait>,
    IEntityTypeConfiguration<HouseRules>,
    IEntityTypeConfiguration<HomeLogEntry>,
    IEntityTypeConfiguration<HomeNotice>,
    IEntityTypeConfiguration<RentChange>,
    IEntityTypeConfiguration<FamilyLink>,
    IEntityTypeConfiguration<MovePlan>,
    IEntityTypeConfiguration<MovePost>,
    IEntityTypeConfiguration<MoveInterest>
{
    public void Configure(EntityTypeBuilder<HomeRequest> builder)
    {
        builder.ToTable("HomeRequests");
        builder.Property(x => x.Area).HasMaxLength(120);
        builder.Property(x => x.City).HasMaxLength(80);
        builder.Property(x => x.Kind).HasMaxLength(10);
        builder.Property(x => x.ForWhom).HasMaxLength(10);
        builder.Property(x => x.MaxRent).HasPrecision(18, 2);
        builder.Property(x => x.MoveInMonth).HasMaxLength(10);
        builder.Property(x => x.Note).HasMaxLength(300);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => x.UserId);
        builder.HasIndex(x => new { x.Status, x.CreatedAt });
    }

    public void Configure(EntityTypeBuilder<HomeOffer> builder)
    {
        builder.ToTable("HomeOffers");
        builder.Property(x => x.Message).HasMaxLength(300);
        builder.HasIndex(x => new { x.RequestId, x.PropertyId }).IsUnique();
        builder.HasIndex(x => x.OwnerId);
    }

    public void Configure(EntityTypeBuilder<VacancyWait> builder)
    {
        builder.ToTable("VacancyWaits");
        builder.HasIndex(x => new { x.PropertyId, x.UserId }).IsUnique();
        builder.HasIndex(x => x.NotifiedAt);
    }

    public void Configure(EntityTypeBuilder<HouseRules> builder)
    {
        builder.ToTable("HouseRules");
        builder.Property(x => x.Bachelors).HasMaxLength(10);
        builder.Property(x => x.Guests).HasMaxLength(10);
        builder.Property(x => x.Cooking).HasMaxLength(10);
        builder.Property(x => x.Pets).HasMaxLength(10);
        builder.Property(x => x.Smoking).HasMaxLength(10);
        builder.Property(x => x.GateClosesAt).HasMaxLength(10);
        builder.Property(x => x.Note).HasMaxLength(300);
        builder.HasIndex(x => x.PropertyId).IsUnique();
    }

    public void Configure(EntityTypeBuilder<HomeLogEntry> builder)
    {
        builder.ToTable("HomeLogEntries");
        builder.Property(x => x.Day).HasMaxLength(10);
        builder.Property(x => x.Title).HasMaxLength(200);
        builder.Property(x => x.Cost).HasPrecision(18, 2);
        builder.Property(x => x.PaidBy).HasMaxLength(10);
        builder.HasIndex(x => new { x.PropertyId, x.Day });
    }

    public void Configure(EntityTypeBuilder<HomeNotice> builder)
    {
        builder.ToTable("HomeNotices");
        builder.Property(x => x.Title).HasMaxLength(120);
        builder.Property(x => x.Body).HasMaxLength(500);
        builder.HasIndex(x => new { x.PropertyId, x.EndsAt });
    }

    public void Configure(EntityTypeBuilder<RentChange> builder)
    {
        builder.ToTable("RentChanges");
        builder.Property(x => x.OldRent).HasPrecision(18, 2);
        builder.Property(x => x.NewRent).HasPrecision(18, 2);
        builder.HasIndex(x => x.PropertyId);
    }

    public void Configure(EntityTypeBuilder<FamilyLink> builder)
    {
        builder.ToTable("FamilyLinks");
        builder.Property(x => x.Token).HasMaxLength(64);
        builder.HasIndex(x => x.UserId).IsUnique();
        builder.HasIndex(x => x.Token).IsUnique();
    }

    public void Configure(EntityTypeBuilder<MovePlan> builder)
    {
        builder.ToTable("MovePlans");
        builder.Property(x => x.MoveDate).HasMaxLength(10);
        builder.Property(x => x.DoneTasks).HasMaxLength(500);
        builder.HasIndex(x => x.UserId).IsUnique();
        builder.HasIndex(x => x.MoveDate);
    }

    public void Configure(EntityTypeBuilder<MovePost> builder)
    {
        builder.ToTable("MovePosts");
        builder.Property(x => x.Kind).HasMaxLength(10);
        builder.Property(x => x.Title).HasMaxLength(120);
        builder.Property(x => x.Area).HasMaxLength(120);
        builder.Property(x => x.ToArea).HasMaxLength(120);
        builder.Property(x => x.Day).HasMaxLength(10);
        builder.Property(x => x.Price).HasPrecision(18, 2);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => x.UserId);
        builder.HasIndex(x => new { x.Status, x.CreatedAt });
    }

    public void Configure(EntityTypeBuilder<MoveInterest> builder)
    {
        builder.ToTable("MoveInterests");
        builder.HasIndex(x => new { x.PostId, x.UserId }).IsUnique();
    }
}
