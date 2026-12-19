namespace Store.Application.Orders.Responses;

/// <summary>
/// A newly placed guest order: the order details plus the secret <see cref="AccessToken"/> that
/// reads it back (<c>GET /api/orders/guest/{accessToken}</c>). The token is returned only here.
/// </summary>
public sealed record GuestOrderCreatedResponse : OrderDetailsResponse
{
    public GuestOrderCreatedResponse(OrderDetailsResponse details, string accessToken)
        : base(details)
    {
        AccessToken = accessToken;
    }

    public string AccessToken { get; init; }
}
