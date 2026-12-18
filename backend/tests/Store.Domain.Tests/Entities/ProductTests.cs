using Shouldly;
using Store.Domain;
using Store.Domain.Entities;

namespace Store.Domain.Tests.Entities;

/// <summary>Admin product rules (data-model.md "Changed: Product").</summary>
public class ProductTests
{
    private static readonly DateTime Now = new(2026, 11, 26, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Create_StartsInactive_WithGivenDetails()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, isFeatured: true, Now);

        product.IsActive.ShouldBeFalse();
        product.CategoryId.ShouldBe(4);
        product.Name.ShouldBe("Test Hoodie");
        product.Slug.ShouldBe("test-hoodie");
        product.Description.ShouldBe("Warm");
        product.Price.ShouldBe(500m);
        product.IsFeatured.ShouldBeTrue();
        product.CreatedAt.ShouldBe(Now);
    }

    [Theory]
    [InlineData("", "slug", 1)]
    [InlineData("  ", "slug", 1)]
    [InlineData("Name", "", 1)]
    [InlineData("Name", " ", 1)]
    [InlineData("Name", "slug", 0)]
    [InlineData("Name", "slug", -1)]
    public void Create_InvalidDetails_Throws(string name, string slug, decimal price)
    {
        Should.Throw<DomainException>(() => Product.Create(4, name, slug, string.Empty, price, false, Now));
    }

    [Fact]
    public void UpdateDetails_ChangesFields_ButNeverActiveFlagOrCreatedDate()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);
        product.Activate();

        product.UpdateDetails(5, "Zip Hoodie", "zip-hoodie", "Warmer", 650.50m, true, compareAtPrice: null);

        product.CategoryId.ShouldBe(5);
        product.Name.ShouldBe("Zip Hoodie");
        product.Slug.ShouldBe("zip-hoodie");
        product.Description.ShouldBe("Warmer");
        product.Price.ShouldBe(650.50m);
        product.IsFeatured.ShouldBeTrue();
        product.IsActive.ShouldBeTrue();
        product.CreatedAt.ShouldBe(Now);
    }

    [Theory]
    [InlineData("", "slug", 1)]
    [InlineData("Name", "", 1)]
    [InlineData("Name", "slug", 0)]
    public void UpdateDetails_InvalidDetails_ThrowsAndKeepsValues(string name, string slug, decimal price)
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);

        Should.Throw<DomainException>(() => product.UpdateDetails(5, name, slug, "x", price, true, compareAtPrice: null));

        product.Name.ShouldBe("Test Hoodie");
        product.Price.ShouldBe(500m);
        product.CategoryId.ShouldBe(4);
    }

    [Fact]
    public void Create_WithoutCompareAtPrice_HasNoDiscount()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);

        product.CompareAtPrice.ShouldBeNull();
    }

    [Fact]
    public void Create_WithHigherCompareAtPrice_KeepsIt()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now, compareAtPrice: 650m);

        product.Price.ShouldBe(500m);
        product.CompareAtPrice.ShouldBe(650m);
    }

    [Theory]
    [InlineData(500)]
    [InlineData(499.99)]
    [InlineData(0)]
    public void Create_CompareAtPriceNotAbovePrice_Throws(decimal compareAtPrice)
    {
        Should.Throw<DomainException>(() => Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now, compareAtPrice));
    }

    [Fact]
    public void UpdateDetails_SetsAndClearsCompareAtPrice()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);

        product.UpdateDetails(4, "Test Hoodie", "test-hoodie", "Warm", 450m, false, compareAtPrice: 500m);
        product.Price.ShouldBe(450m);
        product.CompareAtPrice.ShouldBe(500m);

        product.UpdateDetails(4, "Test Hoodie", "test-hoodie", "Warm", 450m, false, compareAtPrice: null);
        product.CompareAtPrice.ShouldBeNull();
    }

    [Theory]
    [InlineData(450)]
    [InlineData(400)]
    public void UpdateDetails_CompareAtPriceNotAbovePrice_ThrowsAndKeepsValues(decimal compareAtPrice)
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now, compareAtPrice: 600m);

        Should.Throw<DomainException>(() => product.UpdateDetails(4, "Test Hoodie", "test-hoodie", "Warm", 450m, false, compareAtPrice));

        product.Price.ShouldBe(500m);
        product.CompareAtPrice.ShouldBe(600m);
    }

    [Fact]
    public void ActivateAndDeactivate_FlipTheFlag_AndAreIdempotent()
    {
        var product = Product.Create(4, "Test Hoodie", "test-hoodie", "Warm", 500m, false, Now);

        product.Activate();
        product.Activate();
        product.IsActive.ShouldBeTrue();

        product.Deactivate();
        product.Deactivate();
        product.IsActive.ShouldBeFalse();
    }
}
