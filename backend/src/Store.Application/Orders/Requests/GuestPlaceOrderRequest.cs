namespace Store.Application.Orders.Requests;

/// <summary>
/// A cash-on-delivery order placed without an account: the shipping details plus the lines to buy
/// (the guest cart kept by the browser). Prices are always the current product prices.
/// </summary>
public sealed record GuestPlaceOrderRequest(
    string ShippingName,
    string ShippingPhone,
    int GovernorateId,
    string AddressLine,
    string? Notes,
    IReadOnlyList<GuestOrderItemRequest>? Items) : IShippingRequest;

/// <summary>One line of a guest order. A missing value binds as 0 and fails validation.</summary>
public sealed record GuestOrderItemRequest(int VariantId, int Quantity);
