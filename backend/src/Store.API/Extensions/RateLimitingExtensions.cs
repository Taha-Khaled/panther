using System.Threading.RateLimiting;
using Store.API.Errors;

namespace Store.API.Extensions;

/// <summary>
/// Abuse limit for anonymous order placement: a fixed window of
/// <c>RateLimiting:GuestOrdersPerMinute</c> requests (default 10) per client IP. A rejected request
/// gets 429 with the error shape (<c>tooManyRequests</c>) and a <c>Retry-After</c> header.
/// </summary>
public static class RateLimitingExtensions
{
    public const string GuestOrdersPolicy = "GuestOrders";
    public const string GuestOrdersPerMinuteKey = "RateLimiting:GuestOrdersPerMinute";
    public const int DefaultGuestOrdersPerMinute = 10;

    private static readonly TimeSpan Window = TimeSpan.FromMinutes(1);

    public static IServiceCollection AddStoreRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var permitLimit = configuration.GetValue(GuestOrdersPerMinuteKey, DefaultGuestOrdersPerMinute);
        if (permitLimit < 1)
        {
            throw new InvalidOperationException($"'{GuestOrdersPerMinuteKey}' must be 1 or more.");
        }

        services.AddRateLimiter(options =>
        {
            options.AddPolicy(GuestOrdersPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                PartitionKey(context),
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permitLimit,
                    Window = Window,
                    QueueLimit = 0
                }));

            options.OnRejected = (context, _) =>
            {
                context.HttpContext.Response.Headers.RetryAfter = ((int)Window.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);
                return new ValueTask(ErrorResponseWriter.WriteAsync(
                    context.HttpContext,
                    StatusCodes.Status429TooManyRequests,
                    ErrorResponseWriter.ForStatus(StatusCodes.Status429TooManyRequests)));
            };
        });

        return services;
    }

    /// <summary>
    /// Guest orders arrive through the storefront's server (BFF), so every shopper shares its IP. The BFF
    /// passes the shopper's IP in <see cref="ClientIpHeader"/>; the bucket is that IP per calling host.
    /// The header is a hint for a soft abuse limit, not a security boundary.
    /// </summary>
    public static string PartitionKey(HttpContext context)
    {
        var remote = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var client = context.Request.Headers[ClientIpHeader].ToString().Trim();
        return client.Length is > 0 and <= 64 ? $"{remote}|{client}" : remote;
    }

    public const string ClientIpHeader = "X-Client-IP";
}
