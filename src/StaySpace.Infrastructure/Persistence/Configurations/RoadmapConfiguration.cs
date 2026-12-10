using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Roadmap;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class ChatConversationConfiguration : IEntityTypeConfiguration<ChatConversation>
{
    public void Configure(EntityTypeBuilder<ChatConversation> b)
    {
        b.Property(c => c.ParticipantRole).IsRequired().HasMaxLength(20);
        b.HasOne(c => c.Property).WithMany().HasForeignKey(c => c.PropertyId).OnDelete(DeleteBehavior.SetNull);
        b.HasOne(c => c.Owner).WithMany().HasForeignKey(c => c.OwnerId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(c => c.Participant).WithMany().HasForeignKey(c => c.ParticipantId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(c => new { c.OwnerId, c.ParticipantId, c.PropertyId });
    }
}

public class ChatMessageConfiguration : IEntityTypeConfiguration<ChatMessage>
{
    public void Configure(EntityTypeBuilder<ChatMessage> b)
    {
        b.Property(m => m.Body).IsRequired().HasMaxLength(2000);
        b.HasOne(m => m.Conversation).WithMany(c => c.Messages).HasForeignKey(m => m.ConversationId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(m => m.Sender).WithMany().HasForeignKey(m => m.SenderId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(m => new { m.ConversationId, m.CreatedAt });
    }
}

public class DepositLedgerConfiguration : IEntityTypeConfiguration<DepositLedger>
{
    public void Configure(EntityTypeBuilder<DepositLedger> b)
    {
        b.Property(d => d.OriginalAmount).HasPrecision(18, 2);
        b.Property(d => d.CurrentHeldAmount).HasPrecision(18, 2);
        b.Property(d => d.TotalDeducted).HasPrecision(18, 2);
        b.Property(d => d.TotalRefunded).HasPrecision(18, 2);
        b.Property(d => d.Status).IsRequired().HasMaxLength(32);
        b.HasOne(d => d.Property).WithMany().HasForeignKey(d => d.PropertyId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(d => d.Owner).WithMany().HasForeignKey(d => d.OwnerId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(d => d.Tenant).WithMany().HasForeignKey(d => d.TenantId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(d => new { d.OwnerId, d.Status });
        b.HasIndex(d => new { d.TenantId, d.Status });
    }
}

public class DepositLedgerEntryConfiguration : IEntityTypeConfiguration<DepositLedgerEntry>
{
    public void Configure(EntityTypeBuilder<DepositLedgerEntry> b)
    {
        b.Property(e => e.EntryType).IsRequired().HasMaxLength(32);
        b.Property(e => e.Amount).HasPrecision(18, 2);
        b.Property(e => e.Reason).IsRequired().HasMaxLength(500);
        b.Property(e => e.EvidenceImageUrl).HasMaxLength(500);
        b.HasOne(e => e.DepositLedger).WithMany().HasForeignKey(e => e.DepositLedgerId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(e => new { e.DepositLedgerId, e.CreatedAt });
    }
}

public class DepositDisputeConfiguration : IEntityTypeConfiguration<DepositDispute>
{
    public void Configure(EntityTypeBuilder<DepositDispute> b)
    {
        b.Property(d => d.Reason).IsRequired().HasMaxLength(1000);
        b.Property(d => d.EvidenceImageUrl).HasMaxLength(500);
        b.Property(d => d.Status).IsRequired().HasMaxLength(32);
        b.Property(d => d.ResolutionNote).HasMaxLength(1000);
        b.HasOne(d => d.DepositLedger).WithMany().HasForeignKey(d => d.DepositLedgerId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(d => new { d.Status, d.CreatedAt });
    }
}

public class WebPushSubscriptionConfiguration : IEntityTypeConfiguration<WebPushSubscription>
{
    public void Configure(EntityTypeBuilder<WebPushSubscription> b)
    {
        b.Property(w => w.Endpoint).IsRequired().HasMaxLength(1000);
        b.Property(w => w.P256dh).IsRequired().HasMaxLength(300);
        b.Property(w => w.Auth).IsRequired().HasMaxLength(200);
        b.HasOne(w => w.User).WithMany().HasForeignKey(w => w.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(w => new { w.UserId, w.IsActive });
    }
}

public class RoommateProfileConfiguration : IEntityTypeConfiguration<RoommateProfile>
{
    public void Configure(EntityTypeBuilder<RoommateProfile> b)
    {
        b.Property(r => r.PreferredArea).IsRequired().HasMaxLength(100);
        b.Property(r => r.MaxBudget).HasPrecision(18, 2);
        b.Property(r => r.SleepSchedule).IsRequired().HasMaxLength(32);
        b.Property(r => r.FoodPreference).IsRequired().HasMaxLength(32);
        b.Property(r => r.SmokingPolicy).IsRequired().HasMaxLength(32);
        b.Property(r => r.StudyWorkMode).IsRequired().HasMaxLength(32);
        b.Property(r => r.Bio).HasMaxLength(500);
        b.HasOne(r => r.User).WithMany().HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(r => r.UserId).IsUnique();
    }
}

public class PropertyQuestionConfiguration : IEntityTypeConfiguration<PropertyQuestion>
{
    public void Configure(EntityTypeBuilder<PropertyQuestion> b)
    {
        b.Property(q => q.QuestionText).IsRequired().HasMaxLength(600);
        b.Property(q => q.AnswerText).HasMaxLength(1000);
        b.HasOne(q => q.Property).WithMany().HasForeignKey(q => q.PropertyId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(q => q.AskedByUser).WithMany().HasForeignKey(q => q.AskedByUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(q => new { q.PropertyId, q.CreatedAt });
    }
}

public class PropertyVisitScheduleConfiguration : IEntityTypeConfiguration<PropertyVisitSchedule>
{
    public void Configure(EntityTypeBuilder<PropertyVisitSchedule> b)
    {
        b.Property(v => v.Notes).HasMaxLength(500);
        b.Property(v => v.Status).IsRequired().HasMaxLength(32);
        b.HasOne(v => v.Property).WithMany().HasForeignKey(v => v.PropertyId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(v => v.Seeker).WithMany().HasForeignKey(v => v.SeekerId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(v => v.Owner).WithMany().HasForeignKey(v => v.OwnerId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(v => new { v.PropertyId, v.ScheduledStartUtc });
    }
}
