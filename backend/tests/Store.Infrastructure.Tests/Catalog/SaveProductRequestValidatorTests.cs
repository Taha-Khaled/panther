using Shouldly;
using Store.Application.Products.Requests;
using Store.Application.Products.Validators;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>The optional price before discount: null means no discount; when given it must be above the price.</summary>
public class SaveProductRequestValidatorTests
{
    private readonly SaveProductRequestValidator _validator = new();

    private static SaveProductRequest Request(decimal price, decimal? compareAtPrice) =>
        new("Test Hoodie", null, "Warm", price, 4, false, compareAtPrice);

    [Fact]
    public void NullCompareAtPrice_Passes()
    {
        _validator.Validate(Request(500m, null)).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void OmittedCompareAtPrice_DefaultsToNull()
    {
        new SaveProductRequest("Test Hoodie", null, "Warm", 500m, 4, false).CompareAtPrice.ShouldBeNull();
    }

    [Theory]
    [InlineData(500.01)]
    [InlineData(650)]
    [InlineData(1000000)]
    public void HigherCompareAtPrice_Passes(decimal compareAtPrice)
    {
        _validator.Validate(Request(500m, compareAtPrice)).IsValid.ShouldBeTrue();
    }

    [Theory]
    [InlineData(500)]
    [InlineData(499.99)]
    [InlineData(0)]
    [InlineData(-1)]
    public void EqualOrLowerCompareAtPrice_FailsWithMessage(decimal compareAtPrice)
    {
        var result = _validator.Validate(Request(500m, compareAtPrice));

        result.IsValid.ShouldBeFalse();
        result.Errors.ShouldContain(error =>
            error.PropertyName == nameof(SaveProductRequest.CompareAtPrice)
            && error.ErrorMessage == SaveProductRequestValidator.CompareAtPriceNotHigherMessage);
        SaveProductRequestValidator.CompareAtPriceNotHigherMessage.ShouldBe("Price before discount must be higher than the price.");
    }

    [Fact]
    public void CompareAtPriceAboveMaximum_Fails()
    {
        var result = _validator.Validate(Request(500m, SaveProductRequestValidator.MaxPrice + 1));

        result.Errors.ShouldContain(error => error.PropertyName == nameof(SaveProductRequest.CompareAtPrice));
    }

    [Fact]
    public void CompareAtPriceWithMoreThanTwoDecimals_Fails()
    {
        var result = _validator.Validate(Request(500m, 600.123m));

        result.Errors.ShouldContain(error => error.PropertyName == nameof(SaveProductRequest.CompareAtPrice));
    }
}
