using System.Net.Http.Json;

namespace Store.API.Tests.Fixtures;

/// <summary>Test-local shapes and helpers for governorates and guest checkout.</summary>
public sealed record GovernorateBody(int Id, string NameEn, string NameAr, decimal ShippingFee);

/// <summary>The 201 body of <c>POST /api/orders/guest</c>: the order details plus the access token.</summary>
public sealed record GuestOrderBody(
    int Id,
    string OrderNumber,
    string Status,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string ShippingName,
    string ShippingPhone,
    string City,
    int? GovernorateId,
    string AddressLine,
    string? Notes,
    List<OrderLine> Items,
    decimal Subtotal,
    decimal ShippingFee,
    decimal Total,
    bool CanCancel,
    string AccessToken);

public static class GuestOrderRecords
{
    public const string GuestName = "Guest Buyer";
    public const string GuestPhone = "01099990000";

    /// <summary>A valid guest order body for the given <c>(variantId, quantity)</c> lines, delivered to Cairo.</summary>
    public static object GuestOrder(params (int VariantId, int Quantity)[] items) => GuestOrder(ShoppingClient.CairoGovernorateId, items);

    public static object GuestOrder(int governorateId, params (int VariantId, int Quantity)[] items) => new
    {
        shippingName = GuestName,
        shippingPhone = GuestPhone,
        governorateId,
        addressLine = "7 Corniche Street, Maadi",
        notes = (string?)null,
        items = items.Select(item => new { variantId = item.VariantId, quantity = item.Quantity })
    };

    public static Task<HttpResponseMessage> PlaceGuestOrderAsync(this HttpClient client, object body) =>
        client.PostAsJsonAsync("/api/orders/guest", body);

    public static Task<HttpResponseMessage> GetGuestOrderAsync(this HttpClient client, string accessToken) =>
        client.GetAsync($"/api/orders/guest/{Uri.EscapeDataString(accessToken)}");

    public static async Task<List<GovernorateBody>> GetGovernoratesAsync(this HttpClient client, string path = "/api/governorates") =>
        await (await client.GetAsync(path)).ReadOkAsync<List<GovernorateBody>>();

    public static Task<HttpResponseMessage> UpdateShippingFeeAsync(this HttpClient client, int governorateId, object? shippingFee) =>
        client.PutAsJsonAsync($"/api/admin/governorates/{governorateId}", new { shippingFee });
}
