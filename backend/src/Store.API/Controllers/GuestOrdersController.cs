using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Store.API.Extensions;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Responses;
using Store.Application.Orders.Services;

namespace Store.API.Controllers;

/// <summary>
/// Checkout without an account, and reading that order back with its access token. Anyone may
/// call it; placing orders is rate limited per client IP.
/// </summary>
[ApiController]
[Route("api/orders/guest")]
[AllowAnonymous]
public sealed class GuestOrdersController(GuestCheckoutService checkout) : ControllerBase
{
    [HttpPost]
    [EnableRateLimiting(RateLimitingExtensions.GuestOrdersPolicy)]
    [ProducesResponseType<GuestOrderCreatedResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> PlaceOrder([FromBody] GuestPlaceOrderRequest request, CancellationToken cancellationToken)
    {
        var order = await checkout.CheckoutAsync(request, cancellationToken);
        return Created($"/api/orders/guest/{order.AccessToken}", order);
    }

    [HttpGet("{accessToken}")]
    public Task<OrderDetailsResponse> Get(string accessToken, CancellationToken cancellationToken) =>
        checkout.GetAsync(accessToken, cancellationToken);
}
