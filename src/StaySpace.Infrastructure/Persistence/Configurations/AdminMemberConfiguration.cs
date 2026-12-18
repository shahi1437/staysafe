using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Infrastructure.Persistence.Configurations;

public class AdminMemberConfiguration : IEntityTypeConfiguration<AdminMember>
{
    public void Configure(EntityTypeBuilder<AdminMember> builder)
    {
        builder.ToTable("AdminMembers");
        builder.HasIndex(x => x.UserId).IsUnique();
    }
}
