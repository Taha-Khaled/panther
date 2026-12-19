using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Shouldly;
using Store.Domain.Entities;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Persistence.Configurations;

namespace Store.Infrastructure.Tests.Persistence;

/// <summary>
/// The model behind the GuestCheckoutGovernorates migration, checked without a database: the 27
/// seeded governorates, the guest token column and index, and the nullable order owner.
/// </summary>
public class GuestCheckoutModelTests : IDisposable
{
    private readonly AppDbContext _context = new(
        new DbContextOptionsBuilder<AppDbContext>().UseSqlServer("Server=unused;Database=unused").Options);

    public void Dispose() => _context.Dispose();

    [Fact]
    public void Seed_HasThe27GovernoratesInDisplayOrder()
    {
        GovernorateConfiguration.Seed.Count.ShouldBe(27);
        GovernorateConfiguration.Seed[0].ShouldBe(("Cairo", "القاهرة"));
        GovernorateConfiguration.Seed[1].ShouldBe(("Giza", "الجيزة"));
        GovernorateConfiguration.Seed[^1].ShouldBe(("South Sinai", "جنوب سيناء"));
        GovernorateConfiguration.Seed.Select(row => row.NameEn).Distinct().Count().ShouldBe(27);
        GovernorateConfiguration.Seed.Select(row => row.NameAr).Distinct().Count().ShouldBe(27);
    }

    [Fact]
    public void SeedData_IsInTheModel_WithFee50AndIdsMatchingTheOrder()
    {
        var model = _context.GetService<IDesignTimeModel>().Model;

        var rows = model.FindEntityType(typeof(Governorate)).ShouldNotBeNull().GetSeedData().ToList();

        rows.Count.ShouldBe(27);
        rows.ShouldAllBe(row => (decimal)row[nameof(Governorate.ShippingFee)]! == 50m);
        rows.ShouldAllBe(row => (int)row[nameof(Governorate.Id)]! == (int)row[nameof(Governorate.DisplayOrder)]!);
        rows.Single(row => (int)row[nameof(Governorate.Id)]! == 1)[nameof(Governorate.NameAr)].ShouldBe("القاهرة");
    }

    [Fact]
    public void Governorate_NameEnIsUnique()
    {
        var entity = _context.Model.FindEntityType(typeof(Governorate)).ShouldNotBeNull();

        entity.GetIndexes().ShouldContain(index =>
            index.IsUnique && index.Properties.Single().Name == nameof(Governorate.NameEn));
    }

    [Fact]
    public void Order_UserAndGovernorateAreOptional()
    {
        var entity = _context.Model.FindEntityType(typeof(Order)).ShouldNotBeNull();

        entity.FindProperty(nameof(Order.UserId)).ShouldNotBeNull().IsNullable.ShouldBeTrue();
        entity.FindProperty(nameof(Order.GovernorateId)).ShouldNotBeNull().IsNullable.ShouldBeTrue();
        entity.GetForeignKeys().Single(key => key.PrincipalEntityType.ClrType == typeof(Governorate))
            .DeleteBehavior.ShouldBe(DeleteBehavior.Restrict);
    }

    [Fact]
    public void Order_GuestTokenIsUniqueWhenSet_AndComparedExactly()
    {
        var entity = _context.GetService<IDesignTimeModel>().Model.FindEntityType(typeof(Order)).ShouldNotBeNull();
        var token = entity.FindProperty(nameof(Order.GuestAccessToken)).ShouldNotBeNull();

        token.IsNullable.ShouldBeTrue();
        token.GetMaxLength().ShouldBe(64);
        token.GetCollation().ShouldBe("Latin1_General_100_BIN2");
        var index = entity.GetIndexes().Single(candidate => candidate.Properties.Single() == token);
        index.IsUnique.ShouldBeTrue();
        index.GetFilter().ShouldBe("[GuestAccessToken] IS NOT NULL");
        entity.FindProperty("IsGuest").ShouldBeNull();
    }

    [Fact]
    public void Migrations_CoverTheModel()
    {
        _context.Database.GetMigrations().ShouldContain(migration => migration.EndsWith("_GuestCheckoutGovernorates", StringComparison.Ordinal));
        _context.Database.HasPendingModelChanges().ShouldBeFalse();
    }
}
