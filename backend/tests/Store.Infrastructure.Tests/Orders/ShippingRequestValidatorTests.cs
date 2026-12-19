using Shouldly;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Validators;

namespace Store.Infrastructure.Tests.Orders;

/// <summary>The shipping rules shared by the customer checkout and the guest checkout.</summary>
public class ShippingRequestValidatorTests
{
    private readonly PlaceOrderRequestValidator _validator = new();

    private static PlaceOrderRequest Valid() => new("Test Customer", "+201000000000", 1, "12 Tahrir Street", null);

    [Fact]
    public void ValidRequest_Passes()
    {
        _validator.Validate(Valid()).IsValid.ShouldBeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public void MissingOrNonPositiveGovernorate_FailsWithMessage(int governorateId)
    {
        var result = _validator.Validate(Valid() with { GovernorateId = governorateId });

        result.Errors.ShouldHaveSingleItem().PropertyName.ShouldBe(nameof(PlaceOrderRequest.GovernorateId));
        result.Errors[0].ErrorMessage.ShouldBe(ShippingRequestValidator.GovernorateRequiredMessage);
    }

    [Fact]
    public void EmptyRequest_ReportsEveryRequiredField()
    {
        var result = _validator.Validate(new PlaceOrderRequest(string.Empty, string.Empty, 0, string.Empty, null));

        result.Errors.Select(error => error.PropertyName).Distinct().ShouldBe(
            ["ShippingName", "ShippingPhone", "GovernorateId", "AddressLine"],
            ignoreOrder: true);
    }

    [Fact]
    public void InvalidPhoneAndLongNotes_Fail()
    {
        var result = _validator.Validate(Valid() with { ShippingPhone = "+20abc", Notes = new string('n', 501) });

        result.Errors.Select(error => error.PropertyName).Distinct().ShouldBe(["ShippingPhone", "Notes"], ignoreOrder: true);
    }
}
