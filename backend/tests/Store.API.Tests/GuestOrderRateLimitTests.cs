using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;
using static Store.API.Tests.Fixtures.GuestOrderRecords;

namespace Store.API.Tests;

/// <summary>
/// Anonymous order placement is rate limited per client IP (<c>RateLimiting:GuestOrdersPerMinute</c>,
/// default 10; 2 here). Reading an order back is not limited.
/// </summary>
public class GuestOrderRateLimitTests(GuestOrderRateLimitTests.LowLimitFactory factory)
    : IClassFixture<GuestOrderRateLimitTests.LowLimitFactory>
{
    [Fact]
    public async Task ThirdOrderInAMinute_Returns429TooManyRequests_WithRetryAfter()
    {
        using var client = factory.CreateClient();
        var variantId = await factory.VariantIdAsync(CartRecords.RibbedTopWhiteS);

        var first = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 1)));
        var second = await client.PlaceGuestOrderAsync(new { });
        var third = await client.PlaceGuestOrderAsync(GuestOrder((variantId, 1)));

        first.StatusCode.ShouldBe(HttpStatusCode.Created);
        second.StatusCode.ShouldBe(HttpStatusCode.BadRequest); // invalid requests count too
        third.StatusCode.ShouldBe(HttpStatusCode.TooManyRequests);
        var error = await third.ReadErrorAsync();
        error.Code.ShouldBe("tooManyRequests");
        error.Message.ShouldNotBeNullOrWhiteSpace();
        third.Headers.RetryAfter.ShouldNotBeNull().Delta.ShouldBe(TimeSpan.FromSeconds(60));

        var token = (await first.ReadJsonAsync<GuestOrderBody>()).AccessToken;
        for (var read = 0; read < 3; read++)
        {
            (await client.GetGuestOrderAsync(token)).StatusCode.ShouldBe(HttpStatusCode.OK);
        }
    }

    public sealed class LowLimitFactory : StoreApiFactory
    {
        protected override int GuestOrdersPerMinute => 2;
    }
}
