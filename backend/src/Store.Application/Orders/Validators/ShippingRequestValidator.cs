using FluentValidation;
using Store.Application.Common.Validation;
using Store.Application.Orders.Requests;

namespace Store.Application.Orders.Validators;

/// <summary>
/// Shipping rules shared by the customer and the guest checkout (FR-014). Runs on the trimmed
/// request. Whether the governorate exists is checked by the checkout against the database.
/// </summary>
public sealed class ShippingRequestValidator : AbstractValidator<IShippingRequest>
{
    public const int MinNameLength = 2;
    public const int MaxNameLength = 100;
    public const int MinAddressLength = 5;
    public const int MaxAddressLength = 300;
    public const int MaxNotesLength = 500;
    public const string GovernorateRequiredMessage = "Choose a governorate.";

    public ShippingRequestValidator()
    {
        RuleFor(request => request.ShippingName)
            .NotEmpty()
            .Length(MinNameLength, MaxNameLength);

        RuleFor(request => request.ShippingPhone)
            .NotEmpty()
            .MaximumLength(PhoneNumbers.MaxLength)
            .Must(PhoneNumbers.IsValid)
            .WithMessage(PhoneNumbers.InvalidMessage);

        RuleFor(request => request.GovernorateId)
            .GreaterThan(0)
            .WithMessage(GovernorateRequiredMessage);

        RuleFor(request => request.AddressLine)
            .NotEmpty()
            .Length(MinAddressLength, MaxAddressLength);

        RuleFor(request => request.Notes)
            .MaximumLength(MaxNotesLength);
    }
}
