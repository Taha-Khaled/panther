using System.Net;
using Microsoft.AspNetCore.Http;
using Shouldly;
using Store.API.Extensions;

namespace Store.API.Tests;

/// <summary>Guest orders come through the storefront server, so the shopper's IP header splits the bucket.</summary>
public class GuestOrderRateLimitKeyTests
{
    [Fact]
    public void WithoutClientIpHeader_KeyIsTheCallerIp()
    {
        RateLimitingExtensions.PartitionKey(Context("10.0.0.1")).ShouldBe("10.0.0.1");
    }

    [Fact]
    public void WithClientIpHeader_KeyIsCallerAndShopper()
    {
        RateLimitingExtensions.PartitionKey(Context("10.0.0.1", " 41.33.1.2 ")).ShouldBe("10.0.0.1|41.33.1.2");
    }

    [Fact]
    public void DifferentShoppers_GetDifferentKeys()
    {
        var first = RateLimitingExtensions.PartitionKey(Context("10.0.0.1", "41.33.1.2"));
        var second = RateLimitingExtensions.PartitionKey(Context("10.0.0.1", "41.33.1.3"));

        first.ShouldNotBe(second);
    }

    [Fact]
    public void OverlongClientIpHeader_IsIgnored()
    {
        RateLimitingExtensions.PartitionKey(Context("10.0.0.1", new string('x', 65))).ShouldBe("10.0.0.1");
    }

    [Fact]
    public void NoCallerIp_UsesUnknown()
    {
        RateLimitingExtensions.PartitionKey(new DefaultHttpContext()).ShouldBe("unknown");
    }

    private static DefaultHttpContext Context(string remoteIp, string? clientIp = null)
    {
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Parse(remoteIp);
        if (clientIp is not null)
        {
            context.Request.Headers[RateLimitingExtensions.ClientIpHeader] = clientIp;
        }

        return context;
    }
}
