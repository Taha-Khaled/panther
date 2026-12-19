using System.Text.Json.Serialization;
using Store.Domain.Enums;

namespace Store.Application.Orders.Responses;

/// <summary>
/// One order as the admin sees it (contracts/api.md "AdminOrderDetails"): who placed it plus the
/// stored order, and the statuses it may move to next, as names. For a guest order
/// (<see cref="IsGuest"/>) the customer is taken from the shipping details.
/// </summary>
public sealed record AdminOrderDetailsResponse(
    int Id,
    string OrderNumber,
    [property: JsonConverter(typeof(JsonStringEnumConverter<OrderStatus>))] OrderStatus Status,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool IsGuest,
    AdminOrderCustomerResponse Customer,
    string ShippingName,
    string ShippingPhone,
    string City,
    int? GovernorateId,
    string AddressLine,
    string? Notes,
    IReadOnlyList<AdminOrderItemResponse> Items,
    decimal Subtotal,
    decimal ShippingFee,
    decimal Total,
    IReadOnlyList<string> AllowedNextStatuses);

/// <summary>
/// Who placed the order: the account, or for a guest order (<see cref="Id"/> null) the shipping
/// name and phone, with no email.
/// </summary>
public sealed record AdminOrderCustomerResponse(int? Id, string FullName, string? Email, string Phone);

/// <summary>An order line as stored at checkout (snapshot fields).</summary>
public sealed record AdminOrderItemResponse(
    int ProductVariantId,
    string ProductName,
    string ColorName,
    string SizeName,
    decimal UnitPrice,
    int Quantity,
    decimal LineTotal);
