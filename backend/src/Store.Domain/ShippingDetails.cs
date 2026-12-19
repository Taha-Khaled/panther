namespace Store.Domain;

/// <summary>
/// Where and to whom a new order is delivered (cash on delivery). <see cref="City"/> is the
/// snapshot of the governorate's name stored on the order; <see cref="GovernorateId"/> is the
/// governorate chosen at checkout (null only for orders from before governorates existed).
/// </summary>
public sealed record ShippingDetails(
    string Name,
    string Phone,
    string City,
    string AddressLine,
    string? Notes,
    int? GovernorateId = null);
