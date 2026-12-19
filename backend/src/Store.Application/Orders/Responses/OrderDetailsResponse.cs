using System.Text.Json.Serialization;
using Store.Domain.Enums;

namespace Store.Application.Orders.Responses;

/// <summary>
/// One order (contracts/api.md "OrderDetails"), for the customer and the guest. Status is written as
/// its name. <see cref="City"/> is the governorate name stored on the order (free text for orders
/// placed before governorates existed, which have no <see cref="GovernorateId"/>).
/// </summary>
public record OrderDetailsResponse(
    int Id,
    string OrderNumber,
    [property: JsonConverter(typeof(JsonStringEnumConverter<OrderStatus>))] OrderStatus Status,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string ShippingName,
    string ShippingPhone,
    string City,
    int? GovernorateId,
    string AddressLine,
    string? Notes,
    IReadOnlyList<OrderItemResponse> Items,
    decimal Subtotal,
    decimal ShippingFee,
    decimal Total,
    bool CanCancel);
