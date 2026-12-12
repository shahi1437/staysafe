using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class EmailOtpRecordConfiguration : IEntityTypeConfiguration<EmailOtpRecord>
{
    public void Configure(EntityTypeBuilder<EmailOtpRecord> builder)
    {
        builder.ToTable("EmailOtpRecords");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Email).IsRequired().HasMaxLength(150);
        builder.Property(x => x.Purpose).IsRequired().HasMaxLength(40);
        builder.Property(x => x.OtpHash).IsRequired().HasMaxLength(128);

        builder.HasIndex(x => new { x.Email, x.Purpose, x.ConsumedAt });
    }
}
