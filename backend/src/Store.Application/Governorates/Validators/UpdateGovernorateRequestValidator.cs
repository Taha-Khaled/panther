using FluentValidation;
using Store.Application.Governorates.Requests;

namespace Store.Application.Governorates.Validators;

/// <summary>Shipping fee rules: required, 0 to <see cref="MaxShippingFee"/> EGP, at most 2 decimals.</summary>
public sealed class UpdateGovernorateRequestValidator : AbstractValidator<UpdateGovernorateRequest>
{
    public const decimal MaxShippingFee = 100_000m;

    public UpdateGovernorateRequestValidator()
    {
        RuleFor(request => request.ShippingFee)
            .NotNull()
            .InclusiveBetween(0m, MaxShippingFee)
            .PrecisionScale(8, 2, ignoreTrailingZeros: true);
    }
}
