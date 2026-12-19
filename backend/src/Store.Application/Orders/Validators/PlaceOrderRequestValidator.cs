using FluentValidation;
using Store.Application.Orders.Requests;

namespace Store.Application.Orders.Validators;

/// <summary>Customer checkout rules (FR-014): the shared shipping rules. Runs on the trimmed request.</summary>
public sealed class PlaceOrderRequestValidator : AbstractValidator<PlaceOrderRequest>
{
    public PlaceOrderRequestValidator()
    {
        Include(new ShippingRequestValidator());
    }
}
