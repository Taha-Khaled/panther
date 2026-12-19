using FluentValidation;
using Store.Application.Orders.Requests;
using Store.Domain;

namespace Store.Application.Orders.Validators;

/// <summary>
/// Guest checkout rules: the shared shipping rules plus 1 to <see cref="MaxLines"/> lines, each a
/// distinct variant with 1 to <see cref="StoreLimits.MaxQuantityPerVariant"/> units. A variant
/// listed twice is rejected (not summed), so the guest sees exactly what they order.
/// </summary>
public sealed class GuestPlaceOrderRequestValidator : AbstractValidator<GuestPlaceOrderRequest>
{
    public const int MaxLines = 20;
    public const string ItemsRequiredMessage = "Add at least one item.";
    public const string TooManyItemsMessage = "An order can have at most 20 different items.";
    public const string DuplicateVariantMessage = "Each variant may appear only once.";

    public GuestPlaceOrderRequestValidator()
    {
        Include(new ShippingRequestValidator());

        RuleFor(request => request.Items)
            .NotEmpty()
            .WithMessage(ItemsRequiredMessage);

        RuleFor(request => request.Items)
            .Must(items => items!.Count <= MaxLines)
            .WithMessage(TooManyItemsMessage)
            .Must(items => items!.Select(item => item?.VariantId).Distinct().Count() == items!.Count)
            .WithMessage(DuplicateVariantMessage)
            .When(request => request.Items is { Count: > 0 });

        RuleForEach(request => request.Items)
            .NotNull()
            .ChildRules(item =>
            {
                item.RuleFor(line => line.VariantId).GreaterThan(0);
                item.RuleFor(line => line.Quantity).InclusiveBetween(1, StoreLimits.MaxQuantityPerVariant);
            });
    }
}
