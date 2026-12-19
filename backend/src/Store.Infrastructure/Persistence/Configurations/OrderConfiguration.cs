using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Store.Domain.Entities;

namespace Store.Infrastructure.Persistence.Configurations;

public class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        // Safety net for the domain rule: a customer order has a user and no guest token, a guest
        // order has a guest token and no user.
        builder.ToTable("Orders", t => t.HasCheckConstraint(
            "CK_Orders_CustomerOrGuest",
            "([UserId] IS NOT NULL AND [GuestAccessToken] IS NULL) OR ([UserId] IS NULL AND [GuestAccessToken] IS NOT NULL)"));
        builder.HasKey(o => o.Id);

        builder.Property(o => o.OrderNumber).HasMaxLength(20);
        builder.Property(o => o.Status).HasConversion<string>().HasMaxLength(20);
        builder.Property(o => o.Subtotal).HasPrecision(18, 2);
        builder.Property(o => o.ShippingFee).HasPrecision(18, 2);
        builder.Property(o => o.Total).HasPrecision(18, 2);
        builder.Property(o => o.ShippingName).HasMaxLength(100);
        builder.Property(o => o.ShippingPhone).HasMaxLength(20);
        builder.Property(o => o.City).HasMaxLength(100);
        builder.Property(o => o.AddressLine).HasMaxLength(300);
        builder.Property(o => o.Notes).HasMaxLength(500);
        // Binary collation: the token is case-sensitive Base64Url, so lookups must match exactly.
        builder.Property(o => o.GuestAccessToken).HasMaxLength(64).IsUnicode(false).UseCollation("Latin1_General_100_BIN2");
        builder.Property(o => o.RowVersion).IsRowVersion();
        builder.Ignore(o => o.IsGuest);

        builder.HasIndex(o => o.OrderNumber).IsUnique();
        builder.HasIndex(o => o.UserId);
        builder.HasIndex(o => o.Status);
        builder.HasIndex(o => o.CreatedAt);
        builder.HasIndex(o => o.GuestAccessToken).IsUnique().HasFilter("[GuestAccessToken] IS NOT NULL");

        builder.HasOne<Governorate>()
            .WithMany()
            .HasForeignKey(o => o.GovernorateId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(o => o.Items)
            .WithOne(i => i.Order)
            .HasForeignKey(i => i.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(o => o.Items).HasField("_items");
    }
}
