using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// The optional price before discount (compareAtPrice): null means no discount; when given it must be
/// above the price. It appears in every product response; filters, sorting and totals keep using the price.
/// Own database: it changes a seeded product.
/// </summary>
public class AdminProductDiscountTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private const string NotHigherMessage = "Price before discount must be higher than the price.";

    [Fact]
    public async Task Create_WithoutCompareAtPrice_HasNoDiscount()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var product = await (await admin.CreateProductAsync(AdminRecords.ProductBody("Plain Price Tee", tShirts)))
            .ReadOkAsync<AdminProductBody>();

        product.Price.ShouldBe(500m);
        product.CompareAtPrice.ShouldBeNull();
    }

    [Fact]
    public async Task Create_OmittingCompareAtPrice_HasNoDiscount()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.PostAsJsonAsync("/api/admin/products", new
        {
            name = "Omitted Discount Tee",
            description = "No compareAtPrice field",
            price = 300,
            categoryId = tShirts,
            isFeatured = false
        });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var json = await response.Content.ReadAsStringAsync();
        json.ShouldContain("\"compareAtPrice\":null");
    }

    [Fact]
    public async Task Create_WithHigherCompareAtPrice_Returns201WithIt_InDetailsAndAdminList()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(AdminRecords.ProductBody("Created Discount Tee", tShirts, price: 400m, compareAtPrice: 550.5m));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var product = await response.ReadJsonAsync<AdminProductBody>();
        product.Price.ShouldBe(400m);
        product.CompareAtPrice.ShouldBe(550.5m);

        var details = await (await admin.GetAsync($"/api/admin/products/{product.Id}")).ReadOkAsync<AdminProductBody>();
        details.CompareAtPrice.ShouldBe(550.5m);

        var page = await admin.GetAdminProductsAsync("?search=created-discount-tee");
        var row = page.Items.ShouldHaveSingleItem();
        row.Price.ShouldBe(400m);
        row.CompareAtPrice.ShouldBe(550.5m);
    }

    [Theory]
    [InlineData("400")]
    [InlineData("399.99")]
    [InlineData("0")]
    public async Task Create_CompareAtPriceNotAbovePrice_Returns400WithMessage(string compareAtPrice)
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(
            AdminRecords.ProductBody($"Bad Sale Tee {compareAtPrice}", tShirts, price: 400m, compareAtPrice: Parse(compareAtPrice)));

        var errors = await ShouldBeCompareAtPriceErrorAsync(response);
        errors.ShouldContain(NotHigherMessage);
    }

    [Theory]
    [InlineData("1000000.01")]
    [InlineData("500.123")]
    public async Task Create_CompareAtPriceOutOfRangeOrScale_Returns400(string compareAtPrice)
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");

        var response = await admin.CreateProductAsync(
            AdminRecords.ProductBody($"Odd Sale Tee {compareAtPrice}", tShirts, price: 400m, compareAtPrice: Parse(compareAtPrice)));

        await ShouldBeCompareAtPriceErrorAsync(response);
    }

    [Fact]
    public async Task Update_SetsChangesAndClearsCompareAtPrice()
    {
        using var admin = await factory.LoginAdminAsync();
        var product = await admin.CreateProductOkAsync("Update Sale Tee", await factory.CategoryIdAsync("men-t-shirts"));
        var category = product.Category.Id;

        var discounted = await (await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Update Sale Tee", category, price: 450m, compareAtPrice: 600m)))
            .ReadOkAsync<AdminProductBody>();
        discounted.Price.ShouldBe(450m);
        discounted.CompareAtPrice.ShouldBe(600m);

        var changed = await (await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Update Sale Tee", category, price: 450m, compareAtPrice: 500m)))
            .ReadOkAsync<AdminProductBody>();
        changed.CompareAtPrice.ShouldBe(500m);

        var cleared = await (await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Update Sale Tee", category, price: 450m)))
            .ReadOkAsync<AdminProductBody>();
        cleared.Price.ShouldBe(450m);
        cleared.CompareAtPrice.ShouldBeNull();

        var stored = await (await admin.GetAsync($"/api/admin/products/{product.Id}")).ReadOkAsync<AdminProductBody>();
        stored.CompareAtPrice.ShouldBeNull();
    }

    [Fact]
    public async Task Update_CompareAtPriceNotAbovePrice_Returns400_AndNothingChanges()
    {
        using var admin = await factory.LoginAdminAsync();
        var tShirts = await factory.CategoryIdAsync("men-t-shirts");
        var product = await (await admin.CreateProductAsync(AdminRecords.ProductBody("Keep Sale Tee", tShirts, price: 400m, compareAtPrice: 500m)))
            .ReadOkAsync<AdminProductBody>();

        var response = await admin.PutProductAsync(product.Id, AdminRecords.ProductBody("Keep Sale Tee", tShirts, price: 450m, compareAtPrice: 450m));

        (await ShouldBeCompareAtPriceErrorAsync(response)).ShouldContain(NotHigherMessage);
        var after = await (await admin.GetAsync($"/api/admin/products/{product.Id}")).ReadOkAsync<AdminProductBody>();
        after.Price.ShouldBe(400m);
        after.CompareAtPrice.ShouldBe(500m);
    }

    [Fact]
    public async Task SeededProducts_HaveNoDiscount_InEveryResponse()
    {
        using var anonymous = factory.CreateClient();
        using var admin = await factory.LoginAdminAsync();

        var publicPage = await (await anonymous.GetAsync("/api/products?pageSize=48")).ReadOkAsync<ProductPage>();
        publicPage.Items.ShouldNotBeEmpty();
        publicPage.Items.Where(item => item.Slug != "classic-cotton-t-shirt").ShouldAllBe(item => item.CompareAtPrice == null);

        var details = await anonymous.GetStringAsync("/api/products/running-shoes");
        details.ShouldContain("\"compareAtPrice\":null");

        var adminPage = await admin.GetAdminProductsAsync("?search=running-shoes");
        adminPage.Items.ShouldHaveSingleItem().CompareAtPrice.ShouldBeNull();
    }

    [Fact]
    public async Task DiscountedActiveProduct_ShowsCompareAtPriceInPublicListAndDetails_AndFiltersUseThePrice()
    {
        using var admin = await factory.LoginAdminAsync();
        using var anonymous = factory.CreateClient();
        var id = await factory.ProductIdAsync("classic-cotton-t-shirt");
        var seeded = await (await admin.GetAsync($"/api/admin/products/{id}")).ReadOkAsync<AdminProductBody>();
        seeded.CompareAtPrice.ShouldBeNull();

        var updated = await admin.PutProductAsync(id, new
        {
            name = seeded.Name,
            slug = seeded.Slug,
            description = seeded.Description,
            price = seeded.Price,
            categoryId = seeded.Category.Id,
            isFeatured = seeded.IsFeatured,
            compareAtPrice = seeded.Price + 150m
        });
        updated.StatusCode.ShouldBe(HttpStatusCode.OK);

        var page = await (await anonymous.GetAsync($"/api/products?pageSize=48&maxPrice={seeded.Price.ToString(CultureInfo.InvariantCulture)}"))
            .ReadOkAsync<ProductPage>();
        var item = page.Items.Single(candidate => candidate.Slug == "classic-cotton-t-shirt");
        item.Price.ShouldBe(seeded.Price);
        item.CompareAtPrice.ShouldBe(seeded.Price + 150m);

        var aboveSalePrice = await (await anonymous.GetAsync($"/api/products?pageSize=48&minPrice={(seeded.Price + 0.01m).ToString(CultureInfo.InvariantCulture)}"))
            .ReadOkAsync<ProductPage>();
        aboveSalePrice.Items.ShouldNotContain(candidate => candidate.Slug == "classic-cotton-t-shirt");

        using var details = JsonDocument.Parse(await anonymous.GetStringAsync("/api/products/classic-cotton-t-shirt"));
        details.RootElement.GetProperty("price").GetDecimal().ShouldBe(seeded.Price);
        details.RootElement.GetProperty("compareAtPrice").GetDecimal().ShouldBe(seeded.Price + 150m);

        var adminRow = (await admin.GetAdminProductsAsync("?search=classic-cotton-t-shirt")).Items.ShouldHaveSingleItem();
        adminRow.CompareAtPrice.ShouldBe(seeded.Price + 150m);
    }

    private static decimal Parse(string value) => decimal.Parse(value, CultureInfo.InvariantCulture);

    private static async Task<string[]> ShouldBeCompareAtPriceErrorAsync(HttpResponseMessage response)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors.ShouldNotBeNull();
        error.Errors.ShouldContainKey("compareAtPrice");
        return error.Errors["compareAtPrice"];
    }
}
