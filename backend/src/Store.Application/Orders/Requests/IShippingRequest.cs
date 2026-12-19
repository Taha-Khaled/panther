namespace Store.Application.Orders.Requests;

/// <summary>The shipping fields shared by the customer and the guest checkout, validated by one rule set.</summary>
public interface IShippingRequest
{
    string ShippingName { get; }
    string ShippingPhone { get; }
    int GovernorateId { get; }
    string AddressLine { get; }
    string? Notes { get; }
}
