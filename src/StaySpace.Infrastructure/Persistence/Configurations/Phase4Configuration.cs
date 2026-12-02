using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Police;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase4Configuration :
    IEntityTypeConfiguration<TenantProfile>,
    IEntityTypeConfiguration<TenantDocument>,
    IEntityTypeConfiguration<TenantOccupancyHistory>,
    IEntityTypeConfiguration<PoliceOfficerProfile>,
    IEntityTypeConfiguration<PoliceAccessRequest>,
    IEntityTypeConfiguration<PoliceAccessLog>
{
    public void Configure(EntityTypeBuilder<TenantProfile> builder)
    {
        builder.ToTable("TenantProfiles");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.NidNumber).HasMaxLength(40);
        builder.Property(p => p.FatherOrMotherName).HasMaxLength(150);
        builder.Property(p => p.PermanentAddress).HasMaxLength(400);
        builder.Property(p => p.EmergencyContactName).HasMaxLength(120);
        builder.Property(p => p.EmergencyContactPhone).HasMaxLength(30);
        builder.Property(p => p.OccupationOrInstitution).HasMaxLength(150);
        builder.Property(p => p.VerificationStatus).HasMaxLength(30);

        builder.HasIndex(p => p.UserId).IsUnique();
        builder.HasIndex(p => p.NidNumber);

        builder.HasOne(p => p.User)
               .WithOne(u => u.TenantProfile)
               .HasForeignKey<TenantProfile>(p => p.UserId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<TenantDocument> builder)
    {
        builder.ToTable("TenantDocuments");
        builder.HasKey(d => d.Id);

        builder.Property(d => d.DocumentType).IsRequired().HasMaxLength(40);
        builder.Property(d => d.FileUrl).IsRequired().HasMaxLength(500);
        builder.Property(d => d.DocumentNumber).HasMaxLength(60);
        builder.Property(d => d.VerificationStatus).HasMaxLength(30);

        builder.HasIndex(d => d.UserId);

        builder.HasOne(d => d.User)
               .WithMany(u => u.TenantDocuments)
               .HasForeignKey(d => d.UserId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<TenantOccupancyHistory> builder)
    {
        builder.ToTable("TenantOccupancyHistories");
        builder.HasKey(h => h.Id);

        builder.Property(h => h.TenantFullName).IsRequired().HasMaxLength(150);
        builder.Property(h => h.TenantPhone).HasMaxLength(30);
        builder.Property(h => h.TenantEmail).HasMaxLength(150);
        builder.Property(h => h.TenantNidNumber).HasMaxLength(40);
        builder.Property(h => h.RoomNumber).HasMaxLength(40);
        builder.Property(h => h.SeatLabel).HasMaxLength(60);
        builder.Property(h => h.Status).HasMaxLength(30);
        builder.Property(h => h.MonthlyRent).HasPrecision(18, 2);

        builder.HasIndex(h => h.PropertyId);
        builder.HasIndex(h => h.TenantNidNumber);
        builder.HasIndex(h => h.TenantPhone);
        builder.HasIndex(h => h.Status);

        builder.HasOne(h => h.Property)
               .WithMany()
               .HasForeignKey(h => h.PropertyId)
               .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(h => h.TenantUser)
               .WithMany()
               .HasForeignKey(h => h.TenantUserId)
               .OnDelete(DeleteBehavior.SetNull);
    }

    public void Configure(EntityTypeBuilder<PoliceOfficerProfile> builder)
    {
        builder.ToTable("PoliceOfficerProfiles");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.BadgeNumber).IsRequired().HasMaxLength(60);
        builder.Property(p => p.Rank).HasMaxLength(80);
        builder.Property(p => p.ThanaName).IsRequired().HasMaxLength(150);
        builder.Property(p => p.District).HasMaxLength(80);
        builder.Property(p => p.VerificationStatus).HasMaxLength(30);

        builder.HasIndex(p => p.UserId).IsUnique();
        builder.HasIndex(p => p.BadgeNumber);

        builder.HasOne(p => p.User)
               .WithOne(u => u.PoliceProfile)
               .HasForeignKey<PoliceOfficerProfile>(p => p.UserId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<PoliceAccessRequest> builder)
    {
        builder.ToTable("PoliceAccessRequests");
        builder.HasKey(r => r.Id);

        builder.Property(r => r.CaseReferenceNumber).HasMaxLength(80);
        builder.Property(r => r.Reason).IsRequired().HasMaxLength(400);
        builder.Property(r => r.QueryType).HasMaxLength(30);
        builder.Property(r => r.SearchQuery).HasMaxLength(150);

        builder.HasIndex(r => r.OfficerUserId);

        builder.HasOne(r => r.OfficerUser)
               .WithMany()
               .HasForeignKey(r => r.OfficerUserId)
               .OnDelete(DeleteBehavior.Cascade);
    }

    public void Configure(EntityTypeBuilder<PoliceAccessLog> builder)
    {
        builder.ToTable("PoliceAccessLogs");
        builder.HasKey(l => l.Id);

        builder.Property(l => l.OfficerEmail).HasMaxLength(150);
        builder.Property(l => l.BadgeNumber).HasMaxLength(60);
        builder.Property(l => l.ThanaName).HasMaxLength(150);
        builder.Property(l => l.QueryType).HasMaxLength(30);
        builder.Property(l => l.SearchQuery).HasMaxLength(150);
        builder.Property(l => l.Reason).HasMaxLength(400);

        builder.HasIndex(l => l.OfficerUserId);
        builder.HasIndex(l => l.AccessedAt);

        builder.HasOne(l => l.AccessRequest)
               .WithMany()
               .HasForeignKey(l => l.AccessRequestId)
               .OnDelete(DeleteBehavior.Cascade);
    }
}
