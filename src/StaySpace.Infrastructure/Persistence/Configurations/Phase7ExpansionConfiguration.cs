using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Messaging;
using StaySpace.Domain.Entities.Safety;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class Phase7ExpansionConfiguration :
    IEntityTypeConfiguration<SafetyProfile>,
    IEntityTypeConfiguration<SafetyCheckIn>,
    IEntityTypeConfiguration<SosAlert>,
    IEntityTypeConfiguration<ChatConversation>,
    IEntityTypeConfiguration<ChatMessage>,
    IEntityTypeConfiguration<SecurityDepositRecord>
{
    public void Configure(EntityTypeBuilder<SafetyProfile> builder)
    {
        builder.ToTable("SafetyProfiles");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.TrustedContact1Name).HasMaxLength(120);
        builder.Property(x => x.TrustedContact1Phone).HasMaxLength(30);
        builder.Property(x => x.TrustedContact1Email).HasMaxLength(150);
        builder.Property(x => x.TrustedContact2Email).HasMaxLength(150);
        builder.Property(x => x.TrustedContact2Name).HasMaxLength(120);
        builder.Property(x => x.TrustedContact2Phone).HasMaxLength(30);
        builder.HasIndex(x => x.UserId).IsUnique();
    }

    public void Configure(EntityTypeBuilder<SafetyCheckIn> builder)
    {
        builder.ToTable("SafetyCheckIns");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.DestinationLabel).HasMaxLength(200);
        builder.Property(x => x.Status).HasMaxLength(30);
        builder.HasIndex(x => new { x.UserId, x.Status });
    }

    public void Configure(EntityTypeBuilder<SosAlert> builder)
    {
        builder.ToTable("SosAlerts");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.TriggeredVia).HasMaxLength(30);
        builder.Property(x => x.Message).HasMaxLength(500);
        builder.Property(x => x.WhatsAppShareUrl).HasMaxLength(500);
        builder.Property(x => x.TelegramShareUrl).HasMaxLength(500);
        builder.Property(x => x.Status).HasMaxLength(30);
        builder.Property(x => x.AdminNote).HasMaxLength(500);
        builder.HasIndex(x => new { x.UserId, x.Status });
    }

    public void Configure(EntityTypeBuilder<ChatConversation> builder)
    {
        builder.ToTable("ChatConversations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.LastMessagePreview).HasMaxLength(300);
        builder.HasIndex(x => new { x.PropertyId, x.ParticipantUserId, x.OwnerId });
    }

    public void Configure(EntityTypeBuilder<ChatMessage> builder)
    {
        builder.ToTable("ChatMessages");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Body).HasMaxLength(1500);
        builder.HasIndex(x => new { x.ConversationId, x.SentAt });
    }

    public void Configure(EntityTypeBuilder<SecurityDepositRecord> builder)
    {
        builder.ToTable("SecurityDepositRecords");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.InitialAmount).HasPrecision(18, 2);
        builder.Property(x => x.ProposedDeduction).HasPrecision(18, 2);
        builder.Property(x => x.RefundedAmount).HasPrecision(18, 2);
        builder.Property(x => x.AdminAwardedRefund).HasPrecision(18, 2);
        builder.Property(x => x.Status).HasMaxLength(30);
        builder.Property(x => x.DeductionReason).HasMaxLength(600);
        builder.Property(x => x.DisputeReason).HasMaxLength(600);
        builder.Property(x => x.AdminDecisionNote).HasMaxLength(600);
        builder.HasIndex(x => new { x.TenantId, x.Status });
        builder.HasIndex(x => new { x.OwnerId, x.Status });
    }
}
