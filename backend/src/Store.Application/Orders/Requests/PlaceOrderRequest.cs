namespace Store.Application.Orders.Requests;

/// <summary>
/// Shipping details for a cash-on-delivery checkout of the customer's server cart (FR-014). The
/// governorate decides the shipping fee; a missing <see cref="GovernorateId"/> binds as 0.
/// </summary>
public sealed record PlaceOrderRequest(
    string ShippingName,
    string ShippingPhone,
    int GovernorateId,
    string AddressLine,
    string? Notes) : IShippingRequest;
