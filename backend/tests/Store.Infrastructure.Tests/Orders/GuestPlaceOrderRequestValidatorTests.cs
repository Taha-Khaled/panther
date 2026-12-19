using Shouldly;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Validators;
using Store.Domain;

namespace Store.Infrastructure.Tests.Orders;

/// <summary>Guest checkout: the shipping rules plus 1 to 20 distinct variants of 1 to 5 units each.</summary>
public class GuestPlaceOrderRequestValidatorTests
{
    private readonly GuestPlaceOrderRequestValidator _validator = new();

    private static GuestPlaceOrderRequest Request(params GuestOrderItemRequest[] items) =>
        new("Guest Buyer", "01000000005", 1, "5 Nile Street, Giza", null, items);

    [Fact]
    public void OneValidLine_Passes()
    {
        _validator.Validate(Request(new GuestOrderItemRequest(87, 2))).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void TwentyDistinctLines_Pass()
    {
        var items = Enumerable.Range(1, GuestPlaceOrderRequestValidator.MaxLines).Select(id => new GuestOrderItemRequest(id, 1)).ToArray();

        _validator.Validate(Request(items)).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void NoItems_FailsOnItems()
    {
        var result = _validator.Validate(Request());

        result.Errors.ShouldHaveSingleItem().ErrorMessage.ShouldBe(GuestPlaceOrderRequestValidator.ItemsRequiredMessage);
        result.Errors[0].PropertyName.ShouldBe("Items");
    }

    [Fact]
    public void MissingItems_FailsOnItems()
    {
        var result = _validator.Validate(Request() with { Items = null });

        result.Errors.ShouldHaveSingleItem().PropertyName.ShouldBe("Items");
    }

    [Fact]
    public void MoreThanTwentyLines_Fails()
    {
        var items = Enumerable.Range(1, GuestPlaceOrderRequestValidator.MaxLines + 1).Select(id => new GuestOrderItemRequest(id, 1)).ToArray();

        var result = _validator.Validate(Request(items));

        result.Errors.ShouldHaveSingleItem().ErrorMessage.ShouldBe(GuestPlaceOrderRequestValidator.TooManyItemsMessage);
    }

    [Fact]
    public void SameVariantTwice_IsRejectedNotSummed()
    {
        var result = _validator.Validate(Request(new GuestOrderItemRequest(87, 1), new GuestOrderItemRequest(87, 2)));

        result.Errors.ShouldHaveSingleItem().ErrorMessage.ShouldBe(GuestPlaceOrderRequestValidator.DuplicateVariantMessage);
    }

    [Theory]
    [InlineData(0, 1, "Items[0].VariantId")]
    [InlineData(87, 0, "Items[0].Quantity")]
    [InlineData(87, StoreLimits.MaxQuantityPerVariant + 1, "Items[0].Quantity")]
    public void InvalidLine_FailsOnTheLineField(int variantId, int quantity, string property)
    {
        var result = _validator.Validate(Request(new GuestOrderItemRequest(variantId, quantity)));

        result.Errors.ShouldHaveSingleItem().PropertyName.ShouldBe(property);
    }

    [Fact]
    public void NullLine_Fails()
    {
        var result = _validator.Validate(Request(new GuestOrderItemRequest[] { null! }));

        result.Errors.ShouldHaveSingleItem().PropertyName.ShouldBe("Items[0]");
    }

    [Fact]
    public void ShippingRules_AlsoApply()
    {
        var result = _validator.Validate(Request(new GuestOrderItemRequest(87, 1)) with { ShippingName = "A", GovernorateId = 0 });

        result.Errors.Select(error => error.PropertyName).Distinct().ShouldBe(["ShippingName", "GovernorateId"], ignoreOrder: true);
    }
}
