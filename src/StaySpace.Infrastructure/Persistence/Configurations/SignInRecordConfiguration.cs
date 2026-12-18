using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Audit;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class SignInRecordConfiguration : IEntityTypeConfiguration<SignInRecord>
{
    public void Configure(EntityTypeBuilder<SignInRecord> builder)
    {
        builder.ToTable("SignInRecords");
        builder.Property(x => x.Email).HasMaxLength(150);
        builder.Property(x => x.FullName).HasMaxLength(100);
        builder.Property(x => x.Role).HasMaxLength(20);
        builder.Property(x => x.Device).HasMaxLength(60);
        builder.Property(x => x.Network).HasMaxLength(60);
        builder.HasIndex(x => x.CreatedAt);
    }
}
