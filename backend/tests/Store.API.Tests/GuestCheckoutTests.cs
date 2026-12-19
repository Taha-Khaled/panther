using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Shouldly;
using Store.API.Tests.Fixtures;
using Store.Domain.Enums;
using static Store.API.Tests.Fixtures.CartRecords;
using static Store.API.Tests.Fixtures.GuestOrderRecords;

namespace Store.API.Tests;

/// <summary>
/// Checkout without an account: <c>POST /api/orders/guest</c> places a cash-on-delivery order from
/// the lines in the request, <c>GET /api/orders/guest/{accessToken}</c> reads it back, and the admin
/// sees it as a guest order. Own database: these tests change stock and product data.
/// </summary>
public class GuestCheckoutTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private const string SatinBlouseWhiteS = "WTP-010-WHT-S";   // product "satin-blouse"
    private const string LinenShirtBeigeM = "MSH-004-BEG-M";
    private const string GraphicTeeGrayL = "MTS-002-GRY-L";
    private const string ChinosNavyM = "MPT-005-NVY-M";       // price 900

    [Fact]
    public async Task Anonymous_PlacesPendingOrder_DeductsStock_AndGetsAnAccessToken()
    {
        using var client = factory.CreateClient();
        var variantId = await factory.VariantIdAsync(RibbedTopWhiteS);
        var stockBefore = await factory.StockAsync(RibbedTopWhiteS);

        var response = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 2)));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var order = await response.ReadJsonAsync<GuestOrderBody>();
        response.Headers.Location.ShouldNotBeNull().OriginalString.ShouldBe($"/api/orders/guest/{order.AccessToken}");
        order.AccessToken.Length.ShouldBe(43);
        order.AccessToken.ShouldAllBe(character => char.IsAsciiLetterOrDigit(character) || character == '-' || character == '_');
        order.Status.ShouldBe("Pending");
        order.OrderNumber.ShouldStartWith("ORD-");
        order.ShippingName.ShouldBe(GuestName);
        order.ShippingPhone.ShouldBe(GuestPhone);
        order.City.ShouldBe(ShoppingClient.CairoNameAr);
        order.GovernorateId.ShouldBe(ShoppingClient.CairoGovernorateId);
        order.Subtotal.ShouldBe(600m);
        order.ShippingFee.ShouldBe(50m);
        order.Total.ShouldBe(650m);
        order.CanCancel.ShouldBeFalse();
        order.Items.ShouldHaveSingleItem().ShouldBe(new OrderLine(variantId, "Basic Ribbed Top", "White", "S", 300m, 2, 600m));

        (await factory.StockAsync(RibbedTopWhiteS)).ShouldBe(stockBefore - 2);
        await using var context = factory.CreateDbContext();
        var stored = await context.Orders.SingleAsync(saved => saved.Id == order.Id);
        stored.UserId.ShouldBeNull();
        stored.GuestAccessToken.ShouldBe(order.AccessToken);
        stored.GovernorateId.ShouldBe(ShoppingClient.CairoGovernorateId);
        stored.Status.ShouldBe(OrderStatus.Pending);
    }

    [Fact]
    public async Task ResponseJson_HasTheOrderFieldsPlusAccessToken()
    {
        using var client = factory.CreateClient();

        var response = await client.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 1)));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var names = document.RootElement.EnumerateObject().Select(property => property.Name).ToList();
        names.ShouldBe(
        [
            "id", "orderNumber", "status", "createdAt", "updatedAt", "shippingName", "shippingPhone", "city",
            "governorateId", "addressLine", "notes", "items", "subtotal", "shippingFee", "total", "canCancel", "accessToken"
        ], ignoreOrder: true);
    }

    [Fact]
    public async Task UsesTheChosenGovernorateAndCurrentPrices()
    {
        using var client = factory.CreateClient();
        var chinos = await factory.VariantIdAsync(ChinosNavyM);
        var top = await factory.VariantIdAsync(RibbedTopWhiteS);

        var response = await client.PlaceGuestOrderAsync(GuestOrder(3, (chinos, 1), (top, 1))); // Alexandria

        var order = await response.ReadOkAsync<GuestOrderBody>();
        order.City.ShouldBe("الإسكندرية");
        order.GovernorateId.ShouldBe(3);
        order.Subtotal.ShouldBe(1200m);
        order.Total.ShouldBe(1200m + order.ShippingFee);
        order.Items.Select(item => item.ProductVariantId).ShouldBe([chinos, top]);
    }

    [Fact]
    public async Task GetByAccessToken_ReturnsTheOrder_WithoutTheToken()
    {
        using var client = factory.CreateClient();
        var placed = await (await client.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 1))))
            .ReadOkAsync<GuestOrderBody>();

        var response = await client.GetGuestOrderAsync(placed.AccessToken);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadAsStringAsync();
        body.ShouldNotContain("accessToken");
        var order = await response.ReadOrderAsync();
        order.Id.ShouldBe(placed.Id);
        order.OrderNumber.ShouldBe(placed.OrderNumber);
        order.Total.ShouldBe(placed.Total);
        order.CanCancel.ShouldBeFalse();
    }

    [Theory]
    [InlineData("unknown-token-0123456789-0123456789-abc")]
    [InlineData("x")]
    public async Task GetByUnknownToken_Returns404OrderNotFound(string token)
    {
        using var client = factory.CreateClient();

        var response = await client.GetGuestOrderAsync(token);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.ReadErrorAsync()).Code.ShouldBe("orderNotFound");
    }

    [Fact]
    public async Task GetByTokenInOtherCase_Returns404()
    {
        using var client = factory.CreateClient();
        var placed = await (await client.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 1))))
            .ReadOkAsync<GuestOrderBody>();
        var swapped = new string(placed.AccessToken.Select(character =>
            char.IsUpper(character) ? char.ToLowerInvariant(character) : char.ToUpperInvariant(character)).ToArray());

        (await client.GetGuestOrderAsync(swapped)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task GetByTooLongToken_Returns404()
    {
        using var client = factory.CreateClient();

        (await client.GetGuestOrderAsync(new string('a', 65))).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task GuestOrder_IsNotVisibleToCustomers()
    {
        using var anonymous = factory.CreateClient();
        var placed = await (await anonymous.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 1))))
            .ReadOkAsync<GuestOrderBody>();
        using var customer = await factory.LoginDemoCustomerAsync();

        (await customer.GetAsync($"/api/orders/{placed.Id}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await customer.PostAsync($"/api/orders/{placed.Id}/cancel", null)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task LoggedInCustomer_CanAlsoUseTheGuestEndpoint_AndTheirCartIsUntouched()
    {
        var (client, _) = await factory.NewCustomerAsync();
        var variantId = await factory.VariantIdAsync(RibbedTopWhiteS);
        await client.AddToCartAsync(variantId, 1);

        var response = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 1)));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        (await client.GetCartAsync()).ItemCount.ShouldBe(1);
    }

    [Fact]
    public async Task EmptyBody_ReturnsEveryRequiredFieldError()
    {
        using var client = factory.CreateClient();

        var response = await client.PlaceGuestOrderAsync(new { });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors.ShouldNotBeNull().Keys
            .ShouldBe(["shippingName", "shippingPhone", "governorateId", "addressLine", "items"], ignoreOrder: true);
    }

    [Fact]
    public async Task InvalidLines_ReturnFieldErrorsPerLine()
    {
        using var client = factory.CreateClient();

        var response = await client.PlaceGuestOrderAsync(GuestOrder((0, 1), (5, 6)));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys
            .ShouldBe(["items[0].variantId", "items[1].quantity"], ignoreOrder: true);
    }

    [Fact]
    public async Task DuplicateVariant_Returns400OnItems()
    {
        using var client = factory.CreateClient();
        var variantId = await factory.VariantIdAsync(RibbedTopWhiteS);

        var response = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 1), (variantId, 2)));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys.ShouldBe(["items"]);
    }

    [Fact]
    public async Task MoreThanTwentyLines_Returns400OnItems()
    {
        using var client = factory.CreateClient();
        var lines = Enumerable.Range(1, 21).Select(id => (id, 1)).ToArray();

        var response = await client.PlaceGuestOrderAsync(GuestOrder(lines));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys.ShouldBe(["items"]);
    }

    [Fact]
    public async Task UnknownGovernorate_Returns400OnGovernorateId()
    {
        using var client = factory.CreateClient();

        var response = await client.PlaceGuestOrderAsync(GuestOrder(999, (await factory.VariantIdAsync(RibbedTopWhiteS), 1)));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors.ShouldNotBeNull().Keys.ShouldBe(["governorateId"]);
    }

    [Fact]
    public async Task UnknownVariant_Returns409CartChanged_Unavailable()
    {
        using var client = factory.CreateClient();
        var top = await factory.VariantIdAsync(RibbedTopWhiteS);
        var stockBefore = await factory.StockAsync(RibbedTopWhiteS);

        var response = await client.PlaceGuestOrderAsync(GuestOrder((top, 1), (987654, 1)));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("cartChanged");
        var changed = (await response.ReadErrorDetailsAsync()).GetProperty("items").EnumerateArray().ShouldHaveSingleItem();
        changed.GetProperty("itemId").ValueKind.ShouldBe(JsonValueKind.Null);
        changed.GetProperty("variantId").GetInt32().ShouldBe(987654);
        changed.GetProperty("status").GetString().ShouldBe("unavailable");
        changed.GetProperty("maxQuantity").GetInt32().ShouldBe(0);
        (await factory.StockAsync(RibbedTopWhiteS)).ShouldBe(stockBefore);
    }

    [Fact]
    public async Task DeactivatedProduct_Returns409CartChanged_AndChangesNothing()
    {
        using var client = factory.CreateClient();
        var blouse = await factory.VariantIdAsync(SatinBlouseWhiteS);
        var top = await factory.VariantIdAsync(RibbedTopWhiteS);
        var topStock = await factory.StockAsync(RibbedTopWhiteS);
        await using (var context = factory.CreateDbContext())
        {
            await context.Products.Where(product => product.Slug == "satin-blouse")
                .ExecuteUpdateAsync(setters => setters.SetProperty(product => product.IsActive, false));
        }

        var ordersBefore = await GuestOrderCountAsync();
        var response = await client.PlaceGuestOrderAsync(GuestOrder((top, 1), (blouse, 1)));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var changed = (await response.ReadErrorDetailsAsync()).GetProperty("items").EnumerateArray().ShouldHaveSingleItem();
        changed.GetProperty("itemId").ValueKind.ShouldBe(JsonValueKind.Null);
        changed.GetProperty("variantId").GetInt32().ShouldBe(blouse);
        changed.GetProperty("status").GetString().ShouldBe("unavailable");
        (await factory.StockAsync(RibbedTopWhiteS)).ShouldBe(topStock);
        (await GuestOrderCountAsync()).ShouldBe(ordersBefore);
    }

    [Fact]
    public async Task StockBelowQuantity_Returns409CartChanged_WithMaxQuantity()
    {
        using var client = factory.CreateClient();
        var variantId = await factory.VariantIdAsync(LinenShirtBeigeM);
        await SetStockAsync(LinenShirtBeigeM, 2);

        var response = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 3)));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("cartChanged");
        var changed = (await response.ReadErrorDetailsAsync()).GetProperty("items").EnumerateArray().ShouldHaveSingleItem();
        changed.GetProperty("variantId").GetInt32().ShouldBe(variantId);
        changed.GetProperty("status").GetString().ShouldBe("quantityReduced");
        changed.GetProperty("maxQuantity").GetInt32().ShouldBe(2);
        (await factory.StockAsync(LinenShirtBeigeM)).ShouldBe(2);
    }

    [Fact]
    public async Task StockZero_Returns409CartChanged_OutOfStock()
    {
        using var client = factory.CreateClient();
        var variantId = await factory.VariantIdAsync(GraphicTeeGrayL);
        await SetStockAsync(GraphicTeeGrayL, 0);

        var response = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 1)));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var changed = (await response.ReadErrorDetailsAsync()).GetProperty("items").EnumerateArray().ShouldHaveSingleItem();
        changed.GetProperty("status").GetString().ShouldBe("outOfStock");
        changed.GetProperty("maxQuantity").GetInt32().ShouldBe(0);
    }

    [Fact]
    public async Task Admin_SeesTheGuestOrder_WithShippingNameAndPhone()
    {
        using var anonymous = factory.CreateClient();
        var placed = await (await anonymous.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 1))))
            .ReadOkAsync<GuestOrderBody>();
        using var admin = await factory.LoginAdminAsync();

        var row = (await admin.GetAdminOrdersAsync($"?search={placed.OrderNumber}")).Items.ShouldHaveSingleItem();
        row.IsGuest.ShouldBeTrue();
        row.CustomerName.ShouldBe(GuestName);
        row.CustomerPhone.ShouldBe(GuestPhone);
        row.CustomerEmail.ShouldBeNull();

        var details = await (await admin.GetAsync($"/api/admin/orders/{placed.Id}")).ReadOkAsync<AdminOrderBody>();
        details.IsGuest.ShouldBeTrue();
        details.Customer.ShouldBe(new AdminOrderCustomerBody(null, GuestName, null, GuestPhone));
        details.GovernorateId.ShouldBe(ShoppingClient.CairoGovernorateId);
        details.City.ShouldBe(ShoppingClient.CairoNameAr);
        details.AllowedNextStatuses.ShouldBe(["Confirmed", "Cancelled"]);
    }

    [Fact]
    public async Task Admin_FindsGuestOrdersByShippingPhone_AndCustomerOrdersAreNotGuests()
    {
        using var anonymous = factory.CreateClient();
        await anonymous.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 1)));
        using var admin = await factory.LoginAdminAsync();

        var page = await admin.GetAdminOrdersAsync($"?search={GuestPhone}&pageSize=50");

        page.Items.ShouldNotBeEmpty();
        page.Items.ShouldAllBe(row => row.IsGuest && row.CustomerPhone == GuestPhone);
        (await admin.GetAdminOrdersAsync("?search=ORD-0001")).Items.ShouldHaveSingleItem().IsGuest.ShouldBeFalse();
    }

    [Fact]
    public async Task Admin_CancelsAGuestOrder_AndTheStockComesBack()
    {
        using var anonymous = factory.CreateClient();
        var stockBefore = await factory.StockAsync(RibbedTopWhiteS);
        var placed = await (await anonymous.PlaceGuestOrderAsync(GuestOrder((await factory.VariantIdAsync(RibbedTopWhiteS), 2))))
            .ReadOkAsync<GuestOrderBody>();
        using var admin = await factory.LoginAdminAsync();

        var response = await admin.ChangeStatusAsync(placed.Id, "Cancelled");

        (await response.ReadOkAsync<AdminOrderBody>()).Status.ShouldBe("Cancelled");
        (await factory.StockAsync(RibbedTopWhiteS)).ShouldBe(stockBefore);
        (await (await anonymous.GetGuestOrderAsync(placed.AccessToken)).ReadOkAsync<OrderBody>()).Status.ShouldBe("Cancelled");
    }

    private async Task<int> GuestOrderCountAsync()
    {
        await using var context = factory.CreateDbContext();
        return await context.Orders.CountAsync(order => order.UserId == null);
    }

    private async Task SetStockAsync(string sku, int stock)
    {
        await using var context = factory.CreateDbContext();
        await context.ProductVariants.Where(variant => variant.Sku == sku)
            .ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.Stock, stock));
    }
}
