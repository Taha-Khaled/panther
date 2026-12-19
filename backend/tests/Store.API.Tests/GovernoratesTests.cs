using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Shouldly;
using Store.API.Tests.Fixtures;
using static Store.API.Tests.Fixtures.CartRecords;

namespace Store.API.Tests;

/// <summary>
/// Governorates: the public list for checkout, the admin's shipping fee per governorate, and the
/// fee copied onto each order. Own database: the tests change fees.
/// </summary>
public class GovernoratesTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    [Fact]
    public async Task PublicList_IsAnonymous_AndHasThe27GovernoratesInOrder()
    {
        using var client = factory.CreateClient();

        var governorates = await client.GetGovernoratesAsync();

        governorates.Count.ShouldBe(27);
        governorates[0].ShouldBe(new GovernorateBody(1, "Cairo", "القاهرة", 50m));
        governorates[1].NameEn.ShouldBe("Giza");
        governorates[^1].ShouldBe(new GovernorateBody(27, "South Sinai", "جنوب سيناء", governorates[^1].ShippingFee));
        governorates.Select(governorate => governorate.NameEn).Distinct().Count().ShouldBe(27);
    }

    [Fact]
    public async Task PublicList_UsesCamelCaseFields()
    {
        using var client = factory.CreateClient();

        var json = await client.GetStringAsync("/api/governorates");

        json.ShouldStartWith("""[{"id":1,"nameEn":"Cairo","nameAr":""");
        json.ShouldContain("\"shippingFee\":");
    }

    [Fact]
    public async Task AdminList_HasTheSameShape()
    {
        using var admin = await factory.LoginAdminAsync();
        using var anonymous = factory.CreateClient();

        var adminList = await admin.GetGovernoratesAsync("/api/admin/governorates");

        adminList.ShouldBe(await anonymous.GetGovernoratesAsync());
    }

    [Fact]
    public async Task AdminUpdate_ChangesTheFee_AndReturnsTheUpdatedItem()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.UpdateShippingFeeAsync(14, 72.5m); // Suez

        var updated = await response.ReadOkAsync<GovernorateBody>();
        updated.ShouldBe(new GovernorateBody(14, "Suez", "السويس", 72.5m));
        using var anonymous = factory.CreateClient();
        (await anonymous.GetGovernoratesAsync()).Single(governorate => governorate.Id == 14).ShippingFee.ShouldBe(72.5m);
    }

    [Fact]
    public async Task AdminUpdate_ZeroFee_IsAllowed()
    {
        using var admin = await factory.LoginAdminAsync();

        (await (await admin.UpdateShippingFeeAsync(26, 0m)).ReadOkAsync<GovernorateBody>()).ShippingFee.ShouldBe(0m);
    }

    [Theory]
    [InlineData("-1")]
    [InlineData("100000.01")]
    [InlineData("12.345")]
    [InlineData("null")]
    public async Task AdminUpdate_InvalidFee_Returns400OnShippingFee(string fee)
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.PutAsync(
            "/api/admin/governorates/15",
            new StringContent($$"""{ "shippingFee": {{fee}} }""", System.Text.Encoding.UTF8, "application/json"));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors.ShouldNotBeNull().Keys.ShouldBe(["shippingFee"]);
        (await factory.FeeOfAsync(15)).ShouldBe(50m);
    }

    [Fact]
    public async Task AdminUpdate_MissingFee_Returns400()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.PutAsJsonAsync("/api/admin/governorates/15", new { });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys.ShouldBe(["shippingFee"]);
    }

    [Fact]
    public async Task AdminUpdate_UnknownId_Returns404GovernorateNotFound()
    {
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.UpdateShippingFeeAsync(999, 60m);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("governorateNotFound");
    }

    [Fact]
    public async Task CustomerCheckout_ChargesTheGovernorateFee_AndKeepsItWhenTheFeeChangesLater()
    {
        using var admin = await factory.LoginAdminAsync();
        await admin.UpdateShippingFeeAsync(22, 95m); // Aswan
        var (client, _) = await factory.NewCustomerAsync();
        await client.AddToCartAsync(await factory.VariantIdAsync(RibbedTopWhiteS), 1);

        var response = await client.CheckoutAsync(new
        {
            shippingName = "Test Customer",
            shippingPhone = "+201000000000",
            governorateId = 22,
            addressLine = "3 Nile Corniche",
            notes = (string?)null
        });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var order = await response.ReadOrderAsync();
        order.ShippingFee.ShouldBe(95m);
        order.Total.ShouldBe(395m);
        order.City.ShouldBe("أسوان");
        order.GovernorateId.ShouldBe(22);

        await admin.UpdateShippingFeeAsync(22, 120m);

        var again = await (await client.GetAsync($"/api/orders/{order.Id}")).ReadOkAsync<OrderBody>();
        again.ShippingFee.ShouldBe(95m);
        again.Total.ShouldBe(395m);
    }

    [Fact]
    public async Task Cart_ReportsNoShippingFee_SoTheTotalIsTheSubtotal()
    {
        var (client, _) = await factory.NewCustomerAsync();

        var cart = await (await client.AddToCartAsync(await factory.VariantIdAsync(RibbedTopWhiteS), 2)).ReadCartAsync();

        cart.Subtotal.ShouldBe(600m);
        cart.ShippingFee.ShouldBe(0m);
        cart.Total.ShouldBe(600m);
    }
}

internal static class GovernorateFactoryExtensions
{
    public static async Task<decimal> FeeOfAsync(this StoreApiFactory factory, int governorateId)
    {
        await using var context = factory.CreateDbContext();
        return await context.Governorates.Where(governorate => governorate.Id == governorateId)
            .Select(governorate => governorate.ShippingFee)
            .SingleAsync();
    }
}
