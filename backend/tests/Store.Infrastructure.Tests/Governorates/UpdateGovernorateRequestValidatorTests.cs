using Shouldly;
using Store.Application.Governorates.Requests;
using Store.Application.Governorates.Validators;

namespace Store.Infrastructure.Tests.Governorates;

/// <summary>The admin's shipping fee: required, 0 to 100,000 EGP, at most 2 decimals.</summary>
public class UpdateGovernorateRequestValidatorTests
{
    private readonly UpdateGovernorateRequestValidator _validator = new();

    [Theory]
    [InlineData(0)]
    [InlineData(45.5)]
    [InlineData(60.25)]
    [InlineData(100000)]
    public void FeeInRange_Passes(decimal fee)
    {
        _validator.Validate(new UpdateGovernorateRequest(fee)).IsValid.ShouldBeTrue();
    }

    [Theory]
    [InlineData(-0.01)]
    [InlineData(100000.01)]
    [InlineData(50.123)]
    public void FeeOutOfRangeOrTooPrecise_Fails(decimal fee)
    {
        var result = _validator.Validate(new UpdateGovernorateRequest(fee));

        result.Errors.ShouldNotBeEmpty();
        result.Errors.ShouldAllBe(error => error.PropertyName == nameof(UpdateGovernorateRequest.ShippingFee));
    }

    [Fact]
    public void MissingFee_Fails()
    {
        _validator.Validate(new UpdateGovernorateRequest(null)).Errors.ShouldHaveSingleItem()
            .PropertyName.ShouldBe(nameof(UpdateGovernorateRequest.ShippingFee));
    }

    [Fact]
    public void TrailingZeros_DoNotCountAsDecimals()
    {
        _validator.Validate(new UpdateGovernorateRequest(50.500m)).IsValid.ShouldBeTrue();
    }
}
