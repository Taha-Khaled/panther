using System.Text.Json;
using Shouldly;
using Store.Application.Cart.Responses;
using Store.Application.Common.Errors;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Services;
using Store.Domain;
using Store.Domain.Entities;

namespace Store.Infrastructure.Tests.Orders;

/// <summary>
/// The checkout rules shared by the customer and the guest checkout, on in-memory entities: line
/// status, stock deduction with snapshots, the governorate snapshot and the <c>cartChanged</c> details.
/// </summary>
public class CheckoutLinesTests
{
    private static readonly DateTime Now = new(2026, 12, 19, 10, 0, 0, DateTimeKind.Utc);

    [Theory]
    [InlineData(true, 10, 2, CartItemStatus.Available)]
    [InlineData(true, 2, 2, CartItemStatus.Available)]
    [InlineData(true, 1, 2, CartItemStatus.QuantityReduced)]
    [InlineData(true, 0, 1, CartItemStatus.OutOfStock)]
    [InlineData(false, 10, 1, CartItemStatus.Unavailable)]
    public void StatusOf_FollowsTheCartRules(bool active, int stock, int quantity, CartItemStatus expected)
    {
        var line = new CheckoutLine(null, 7, Variant(stock, active), quantity);

        CheckoutLines.StatusOf(line).ShouldBe(expected);
    }

    [Fact]
    public void StatusOf_UnknownVariant_IsUnavailable()
    {
        CheckoutLines.StatusOf(new CheckoutLine(null, 999, null, 1)).ShouldBe(CartItemStatus.Unavailable);
    }

    [Fact]
    public void FindChanged_ListsOnlyLinesThatCannotBeBought()
    {
        var ok = new CheckoutLine(1, 7, Variant(10), 2);
        var reduced = new CheckoutLine(2, 8, Variant(1), 3);
        var unknown = new CheckoutLine(null, 999, null, 1);

        var changed = CheckoutLines.FindChanged([ok, reduced, unknown]);

        changed.Select(entry => (entry.Line, entry.Status)).ShouldBe(
        [
            (reduced, CartItemStatus.QuantityReduced),
            (unknown, CartItemStatus.Unavailable)
        ]);
    }

    [Fact]
    public void Purchase_DeductsStock_AndSnapshotsTheCurrentCatalogData()
    {
        var variant = Variant(10);

        var item = CheckoutLines.Purchase(new CheckoutLine(null, variant.Id, variant, 3));

        variant.Stock.ShouldBe(7);
        item.ProductName.ShouldBe("Linen Shirt");
        item.ColorName.ShouldBe("Navy");
        item.SizeName.ShouldBe("L");
        item.UnitPrice.ShouldBe(450m);
        item.Quantity.ShouldBe(3);
    }

    [Fact]
    public void Purchase_NotEnoughStock_ThrowsCartChangedAndLeavesStock()
    {
        var variant = Variant(1);

        var error = Should.Throw<ConflictException>(() => CheckoutLines.Purchase(new CheckoutLine(5, 7, variant, 2)));

        error.Code.ShouldBe(ErrorCodes.CartChanged);
        variant.Stock.ShouldBe(1);
    }

    [Fact]
    public void Purchase_UnknownVariant_ThrowsCartChanged()
    {
        Should.Throw<ConflictException>(() => CheckoutLines.Purchase(new CheckoutLine(null, 999, null, 1)))
            .Code.ShouldBe(ErrorCodes.CartChanged);
    }

    [Fact]
    public void CartChanged_DetailsGiveItemIdVariantStatusAndMaxQuantity()
    {
        var cartLine = new CheckoutLine(41, 7, Variant(3), 4);
        var guestLine = new CheckoutLine(null, 8, Variant(9), 1);
        var unknown = new CheckoutLine(null, 999, null, 1);

        var error = CheckoutLines.CartChanged(
        [
            (cartLine, CartItemStatus.QuantityReduced),
            (guestLine, CartItemStatus.Unavailable),
            (unknown, CartItemStatus.Unavailable)
        ]);

        error.Code.ShouldBe(ErrorCodes.CartChanged);
        error.Message.ShouldBe(CheckoutLines.CartChangedMessage);
        using var details = JsonDocument.Parse(JsonSerializer.Serialize(error.Details, JsonSerializerOptions.Web));
        var items = details.RootElement.GetProperty("items").EnumerateArray().ToList();
        items.Select(item => item.GetRawText()).ShouldBe(
        [
            """{"itemId":41,"variantId":7,"status":"quantityReduced","maxQuantity":3}""",
            """{"itemId":null,"variantId":8,"status":"unavailable","maxQuantity":5}""",
            """{"itemId":null,"variantId":999,"status":"unavailable","maxQuantity":0}"""
        ]);
    }

    [Fact]
    public void ToShipping_StoresTheArabicNameAsCityAndKeepsTheGovernorateId()
    {
        var governorate = new Governorate("Giza", "الجيزة", 65m, 2);
        typeof(Governorate).GetProperty(nameof(Governorate.Id))!.SetValue(governorate, 2);
        var request = new PlaceOrderRequest("Guest Buyer", "01000000005", 2, "5 Nile Street", "Call first");

        var shipping = CheckoutLines.ToShipping(request, governorate);

        shipping.ShouldBe(new ShippingDetails("Guest Buyer", "01000000005", "الجيزة", "5 Nile Street", "Call first", 2));
    }

    /// <summary>A variant of an in-memory product (price 450) with its navigations set as EF Core would.</summary>
    private static ProductVariant Variant(int stock, bool active = true)
    {
        var product = new Product(4, "Linen Shirt", "linen-shirt", "Light", 450m, active, false, Now);
        var variant = new ProductVariant(1, 3, 4, "LIN-NVY-L", stock);
        SetNavigation(variant, nameof(ProductVariant.Product), product);
        SetNavigation(variant, nameof(ProductVariant.Color), new Color("Navy", "#1F2A44"));
        SetNavigation(variant, nameof(ProductVariant.Size), new Size("L", 4));
        return variant;
    }

    private static void SetNavigation(ProductVariant variant, string property, object value) =>
        typeof(ProductVariant).GetProperty(property)!.SetValue(variant, value);
}
