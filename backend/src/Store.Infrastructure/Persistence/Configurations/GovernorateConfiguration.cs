using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Store.Domain.Entities;

namespace Store.Infrastructure.Persistence.Configurations;

/// <summary>
/// Egypt's 27 governorates. They are reference data that must exist in every environment,
/// production included, where only migrations are applied; so they are seeded with
/// <c>HasData</c> (written into the migration), not by the runtime seeder.
/// </summary>
public class GovernorateConfiguration : IEntityTypeConfiguration<Governorate>
{
    public const decimal DefaultShippingFee = 50m;

    /// <summary>Seed rows in display order; the id is the position (1-based).</summary>
    public static readonly IReadOnlyList<(string NameEn, string NameAr)> Seed =
    [
        ("Cairo", "القاهرة"),
        ("Giza", "الجيزة"),
        ("Alexandria", "الإسكندرية"),
        ("Qalyubia", "القليوبية"),
        ("Sharqia", "الشرقية"),
        ("Dakahlia", "الدقهلية"),
        ("Gharbia", "الغربية"),
        ("Monufia", "المنوفية"),
        ("Beheira", "البحيرة"),
        ("Kafr El Sheikh", "كفر الشيخ"),
        ("Damietta", "دمياط"),
        ("Port Said", "بورسعيد"),
        ("Ismailia", "الإسماعيلية"),
        ("Suez", "السويس"),
        ("Faiyum", "الفيوم"),
        ("Beni Suef", "بني سويف"),
        ("Minya", "المنيا"),
        ("Asyut", "أسيوط"),
        ("Sohag", "سوهاج"),
        ("Qena", "قنا"),
        ("Luxor", "الأقصر"),
        ("Aswan", "أسوان"),
        ("Red Sea", "البحر الأحمر"),
        ("New Valley", "الوادي الجديد"),
        ("Matrouh", "مطروح"),
        ("North Sinai", "شمال سيناء"),
        ("South Sinai", "جنوب سيناء")
    ];

    public void Configure(EntityTypeBuilder<Governorate> builder)
    {
        builder.ToTable("Governorates", t => t.HasCheckConstraint("CK_Governorates_ShippingFee", "[ShippingFee] >= 0"));
        builder.HasKey(g => g.Id);

        builder.Property(g => g.NameEn).HasMaxLength(50);
        builder.Property(g => g.NameAr).HasMaxLength(50);
        builder.Property(g => g.ShippingFee).HasPrecision(18, 2);

        builder.HasIndex(g => g.NameEn).IsUnique();

        builder.HasData(Seed.Select((governorate, index) => new
        {
            Id = index + 1,
            governorate.NameEn,
            governorate.NameAr,
            ShippingFee = DefaultShippingFee,
            DisplayOrder = index + 1
        }));
    }
}
