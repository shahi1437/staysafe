using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Marketplace;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class MarketplaceConfiguration :
    IEntityTypeConfiguration<Advertisement>,
    IEntityTypeConfiguration<AdvertisementBoost>,
    IEntityTypeConfiguration<AdvertisementPayment>,
    IEntityTypeConfiguration<Refund>
{
    public void Configure(EntityTypeBuilder<Advertisement> builder)
    {
        builder.ToTable("Advertisements");
        builder.HasKey(a => a.Id);

        builder.Property(a => a.Title).IsRequired().HasMaxLength(200);
        builder.Property(a => a.Status).IsRequired().HasMaxLength(40);
        builder.Property(a => a.MonthlyRent).HasPrecision(18, 2);
        builder.Property(a => a.GasBill).HasPrecision(18, 2);
        builder.Property(a => a.WaterBill).HasPrecision(18, 2);
        builder.Property(a => a.SecurityDeposit).HasPrecision(18, 2);
        builder.Property(a => a.PackageFee).HasPrecision(18, 2);

        builder.HasIndex(a => new { a.Status, a.IsApprovedByAdmin, a.IsBoosted, a.EndDate });
        builder.HasIndex(a => a.PropertyId);
        builder.HasIndex(a => a.OwnerId);

        builder.HasOne(a => a.Property)
               .WithMany()
               .HasForeignKey(a => a.PropertyId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<AdvertisementBoost> builder)
    {
        builder.ToTable("AdvertisementBoosts");
        builder.HasKey(b => b.Id);

        builder.Property(b => b.BoostPlanName).HasMaxLength(100);
        builder.Property(b => b.TotalCost).HasPrecision(18, 2);

        builder.HasOne(b => b.Advertisement)
               .WithMany(a => a.Boosts)
               .HasForeignKey(b => b.AdvertisementId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<AdvertisementPayment> builder)
    {
        builder.ToTable("AdvertisementPayments");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.PaymentType).HasMaxLength(40);
        builder.Property(p => p.TransactionId).HasMaxLength(100);
        builder.Property(p => p.ReceiptNumber).HasMaxLength(60);
        builder.Property(p => p.Amount).HasPrecision(18, 2);

        builder.HasIndex(p => p.TransactionId);

        builder.HasOne(p => p.Advertisement)
               .WithMany(a => a.Payments)
               .HasForeignKey(p => p.AdvertisementId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<Refund> builder)
    {
        builder.ToTable("Refunds");
        builder.HasKey(r => r.Id);

        builder.Property(r => r.Status).HasMaxLength(40);
        builder.Property(r => r.Reason).HasMaxLength(300);
        builder.Property(r => r.TotalPaidAmount).HasPrecision(18, 2);
        builder.Property(r => r.RefundAmount).HasPrecision(18, 2);

        builder.HasOne(r => r.Advertisement)
               .WithMany(a => a.Refunds)
               .HasForeignKey(r => r.AdvertisementId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}
