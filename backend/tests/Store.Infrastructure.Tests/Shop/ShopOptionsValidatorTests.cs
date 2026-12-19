using Shouldly;
using Store.Application.Common;

namespace Store.Infrastructure.Tests.Shop;

/// <summary>
/// 004 research R4 (low-stock threshold ≥ 1). The shipping fee is no longer configured here: each
/// governorate has its own fee.
/// </summary>
public class ShopOptionsValidatorTests
{
    private readonly ShopOptionsValidator _validator = new();

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    public void ThresholdOfOneOrMore_Passes(int threshold)
    {
        _validator.Validate(null, new ShopOptions { LowStockThreshold = threshold }).Succeeded.ShouldBeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void ThresholdBelowOne_FailsNamingTheKey(int threshold)
    {
        var result = _validator.Validate(null, new ShopOptions { LowStockThreshold = threshold });

        result.Failed.ShouldBeTrue();
        result.Failures.ShouldBe(["'Shop:LowStockThreshold' must be 1 or more."]);
    }

    [Fact]
    public void DefaultThreshold_Is3()
    {
        new ShopOptions().LowStockThreshold.ShouldBe(3);
    }

    [Fact]
    public void ShippingFee_IsNoLongerAShopSetting()
    {
        typeof(ShopOptions).GetProperty("ShippingFee").ShouldBeNull();
    }
}
