using Microsoft.Extensions.Options;

namespace Store.Application.Common;

/// <summary>
/// The "Shop" configuration section (004 research R4). Not a secret. The shipping fee is no longer
/// configured here: each governorate has its own fee, edited by the admin and stored on each order.
/// </summary>
public sealed class ShopOptions
{
    public const string SectionName = "Shop";
    public const int DefaultLowStockThreshold = 3;

    /// <summary>A variant with stock from 1 to this value is low stock (admin product list and dashboard).</summary>
    public int LowStockThreshold { get; set; } = DefaultLowStockThreshold;
}

/// <summary>Stops startup with a message naming each invalid key (all failures reported together).</summary>
public sealed class ShopOptionsValidator : IValidateOptions<ShopOptions>
{
    public const string LowStockThresholdTooSmall = "'Shop:LowStockThreshold' must be 1 or more.";

    public ValidateOptionsResult Validate(string? name, ShopOptions options)
    {
        var failures = new List<string>();
        if (options.LowStockThreshold < 1)
        {
            failures.Add(LowStockThresholdTooSmall);
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}
