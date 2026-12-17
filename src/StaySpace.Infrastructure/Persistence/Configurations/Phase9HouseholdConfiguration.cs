using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Community;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase9HouseholdConfiguration :
    IEntityTypeConfiguration<ManualPayment>,
    IEntityTypeConfiguration<ListingReport>,
    IEntityTypeConfiguration<TenancyInvite>,
    IEntityTypeConfiguration<Mess>,
    IEntityTypeConfiguration<MessMember>,
    IEntityTypeConfiguration<MessMeal>,
    IEntityTypeConfiguration<MessEntry>
{
    public void Configure(EntityTypeBuilder<ManualPayment> builder)
    {
        builder.ToTable("ManualPayments");
        builder.Property(x => x.Channel).HasMaxLength(20);
        builder.Property(x => x.TrxId).HasMaxLength(40);
        builder.Property(x => x.SenderPhone).HasMaxLength(20);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.Property(x => x.RejectReason).HasMaxLength(300);
        builder.HasIndex(x => x.InvoiceId);
        builder.HasIndex(x => new { x.OwnerId, x.Status });
        builder.HasIndex(x => x.TrxId);
    }

    public void Configure(EntityTypeBuilder<ListingReport> builder)
    {
        builder.ToTable("ListingReports");
        builder.Property(x => x.Reason).HasMaxLength(30);
        builder.Property(x => x.Details).HasMaxLength(500);
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => new { x.PropertyId, x.ReporterId }).IsUnique();
    }

    public void Configure(EntityTypeBuilder<TenancyInvite> builder)
    {
        builder.ToTable("TenancyInvites");
        builder.Property(x => x.Status).HasMaxLength(20);
        builder.HasIndex(x => new { x.TenantUserId, x.Status });
        builder.HasIndex(x => x.HistoryId).IsUnique();
    }

    public void Configure(EntityTypeBuilder<Mess> builder)
    {
        builder.ToTable("Messes");
        builder.Property(x => x.Name).HasMaxLength(80);
        builder.Property(x => x.JoinCode).HasMaxLength(12);
        builder.HasIndex(x => x.JoinCode).IsUnique();
        builder.HasIndex(x => x.ManagerUserId);
    }

    public void Configure(EntityTypeBuilder<MessMember> builder)
    {
        builder.ToTable("MessMembers");
        builder.Property(x => x.Name).HasMaxLength(80);
        builder.HasIndex(x => x.MessId);
        builder.HasIndex(x => x.UserId);
    }

    public void Configure(EntityTypeBuilder<MessMeal> builder)
    {
        builder.ToTable("MessMeals");
        builder.Property(x => x.Day).HasMaxLength(10);
        builder.Property(x => x.Meals).HasPrecision(18, 2);
        builder.HasIndex(x => new { x.MemberId, x.Day }).IsUnique();
        builder.HasIndex(x => new { x.MessId, x.Day });
    }

    public void Configure(EntityTypeBuilder<MessEntry> builder)
    {
        builder.ToTable("MessEntries");
        builder.Property(x => x.Day).HasMaxLength(10);
        builder.Property(x => x.Kind).HasMaxLength(20);
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.Note).HasMaxLength(200);
        builder.HasIndex(x => new { x.MessId, x.Day });
    }
}
