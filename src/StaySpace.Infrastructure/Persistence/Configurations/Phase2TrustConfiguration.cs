using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Trust;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class RentalAgreementPhase2Configuration : IEntityTypeConfiguration<RentalAgreement>
{
    public void Configure(EntityTypeBuilder<RentalAgreement> builder)
    {
        builder.Property(a => a.Status).HasMaxLength(32).HasDefaultValue("Draft");
        builder.Property(a => a.DocumentHash).HasMaxLength(128);
        builder.Property(a => a.QrVerificationCode).HasMaxLength(64);
        builder.Property(a => a.OwnerResponsibilities).HasMaxLength(2000);
        builder.Property(a => a.TenantResponsibilities).HasMaxLength(2000);
        builder.Property(a => a.OwnerSignedIp).HasMaxLength(64);
        builder.Property(a => a.TenantSignedIp).HasMaxLength(64);
        builder.Property(a => a.RevocationReason).HasMaxLength(500);

        builder.HasOne(a => a.Property)
            .WithMany()
            .HasForeignKey(a => a.PropertyId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(a => a.QrVerificationCode).IsUnique();
        builder.HasIndex(a => new { a.OwnerId, a.Status });
        builder.HasIndex(a => new { a.TenantId, a.Status });
    }
}

public class AgreementVersionConfiguration : IEntityTypeConfiguration<AgreementVersion>
{
    public void Configure(EntityTypeBuilder<AgreementVersion> builder)
    {
        builder.Property(v => v.DocumentHash).IsRequired().HasMaxLength(128);
        builder.Property(v => v.ChangeSummary).IsRequired().HasMaxLength(300);
        builder.Property(v => v.OwnerResponsibilities).HasMaxLength(2000);
        builder.Property(v => v.TenantResponsibilities).HasMaxLength(2000);
        builder.Property(v => v.MonthlyRent).HasPrecision(18, 2);
        builder.Property(v => v.SecurityDeposit).HasPrecision(18, 2);

        builder.HasOne(v => v.RentalAgreement)
            .WithMany()
            .HasForeignKey(v => v.RentalAgreementId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(v => new { v.RentalAgreementId, v.VersionNumber }).IsUnique();
    }
}

public class AgreementOtpChallengeConfiguration : IEntityTypeConfiguration<AgreementOtpChallenge>
{
    public void Configure(EntityTypeBuilder<AgreementOtpChallenge> builder)
    {
        builder.Property(o => o.SignerRole).IsRequired().HasMaxLength(20);
        builder.Property(o => o.DocumentHash).IsRequired().HasMaxLength(128);
        builder.Property(o => o.OtpHash).IsRequired().HasMaxLength(128);
        builder.Property(o => o.DeliveryStatus).IsRequired().HasMaxLength(32);
        builder.Property(o => o.DeliveryDetail).HasMaxLength(300);
        builder.Property(o => o.RequestedIp).HasMaxLength(64);

        builder.HasOne(o => o.RentalAgreement)
            .WithMany()
            .HasForeignKey(o => o.RentalAgreementId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(o => o.User)
            .WithMany()
            .HasForeignKey(o => o.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(o => new { o.RentalAgreementId, o.UserId, o.CreatedAt });
    }
}

public class PropertyPoliceVerificationConfiguration : IEntityTypeConfiguration<PropertyPoliceVerification>
{
    public void Configure(EntityTypeBuilder<PropertyPoliceVerification> builder)
    {
        builder.Property(p => p.Status).IsRequired().HasMaxLength(32);
        builder.Property(p => p.SubmissionNote).HasMaxLength(500);
        builder.Property(p => p.PrivateDocumentUrl).HasMaxLength(500);
        builder.Property(p => p.VerifiedByRole).HasMaxLength(32);
        builder.Property(p => p.ReviewNote).HasMaxLength(500);
        builder.Property(p => p.RevocationReason).HasMaxLength(500);

        builder.HasOne(p => p.Property)
            .WithMany()
            .HasForeignKey(p => p.PropertyId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(p => p.SubmittedByOwner)
            .WithMany()
            .HasForeignKey(p => p.SubmittedByOwnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(p => p.PropertyId).IsUnique();
        builder.HasIndex(p => new { p.Status, p.ExpiresAt });
    }
}
