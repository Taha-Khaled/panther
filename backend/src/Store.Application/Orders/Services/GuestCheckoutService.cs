using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Validation;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Responses;
using Store.Domain;
using Store.Domain.Entities;

namespace Store.Application.Orders.Services;

/// <summary>
/// Cash-on-delivery checkout without an account. The lines come from the request (the browser's
/// guest cart) and are bought at the current product prices; the shipping fee is the chosen
/// governorate's current fee. Stock is deducted with the same rowversion-guarded retry as the
/// customer checkout, so a guest can never oversell either. The order is read back with a random
/// access token returned once, at creation.
/// </summary>
public sealed class GuestCheckoutService(
    IAppDbContext db,
    IOrderNumberGenerator orderNumbers,
    IValidator<GuestPlaceOrderRequest> validator,
    TimeProvider timeProvider,
    ILogger<GuestCheckoutService> logger)
{
    public async Task<GuestOrderCreatedResponse> CheckoutAsync(
        GuestPlaceOrderRequest request,
        CancellationToken cancellationToken = default)
    {
        var normalized = Normalize(request);
        await validator.ValidateOrThrowAsync(normalized, cancellationToken);
        var governorate = await CheckoutLines.GetGovernorateAsync(db, normalized.GovernorateId, cancellationToken);
        var shipping = CheckoutLines.ToShipping(normalized, governorate);
        var accessToken = GuestAccessTokens.Create();

        var attempt = 0;
        var order = await ConcurrencyRetry.RunAsync(
            db,
            token => PlaceOnceAsync(normalized.Items!, shipping, governorate.ShippingFee, accessToken, ++attempt, token),
            CheckoutConflict,
            cancellationToken);

        return new GuestOrderCreatedResponse(OrderMapping.ToDetails(order), accessToken);
    }

    /// <summary>The guest order with this access token, else 404 <c>orderNotFound</c>.</summary>
    public async Task<OrderDetailsResponse> GetAsync(string accessToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(accessToken) || accessToken.Length > GuestAccessTokens.MaxLength)
        {
            throw OrderNotFound();
        }

        return await db.Orders
            .AsNoTracking()
            .Where(order => order.UserId == null && order.GuestAccessToken == accessToken)
            .Select(OrderMapping.ToDetailsExpression)
            .SingleOrDefaultAsync(cancellationToken)
        ?? throw OrderNotFound();
    }

    /// <summary>One attempt; runs inside the transaction opened by <see cref="ConcurrencyRetry"/>.</summary>
    private async Task<Order> PlaceOnceAsync(
        IReadOnlyList<GuestOrderItemRequest> requested,
        ShippingDetails shipping,
        decimal shippingFee,
        string accessToken,
        int attempt,
        CancellationToken cancellationToken)
    {
        var lines = await LoadLinesAsync(requested, cancellationToken);
        var changed = CheckoutLines.FindChanged(lines);
        if (changed.Count > 0)
        {
            logger.LogInformation("Guest checkout refused: {ChangedCount} of {LineCount} lines changed", changed.Count, lines.Count);
            throw CheckoutLines.CartChanged(changed);
        }

        var items = lines.Select(CheckoutLines.Purchase).ToList();
        var orderNumber = await orderNumbers.NextAsync(cancellationToken);
        var order = Order.CreateGuestPending(
            orderNumber,
            accessToken,
            shipping,
            items,
            shippingFee,
            timeProvider.GetUtcNow().UtcDateTime);

        db.Orders.Add(order);
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Guest order {OrderNumber} placed ({LineCount} lines, governorate {GovernorateId}, attempt {Attempt})",
            order.OrderNumber,
            items.Count,
            shipping.GovernorateId,
            attempt);
        return order;
    }

    /// <summary>The requested lines in request order, each with its tracked variant (null when unknown).</summary>
    private async Task<List<CheckoutLine>> LoadLinesAsync(
        IReadOnlyList<GuestOrderItemRequest> requested,
        CancellationToken cancellationToken)
    {
        var variantIds = requested.Select(item => item.VariantId).ToList();
        var variants = await db.ProductVariants
            .Include(variant => variant.Product)
            .Include(variant => variant.Color)
            .Include(variant => variant.Size)
            .Where(variant => variantIds.Contains(variant.Id))
            .ToDictionaryAsync(variant => variant.Id, cancellationToken);

        return requested
            .Select(item => new CheckoutLine(null, item.VariantId, variants.GetValueOrDefault(item.VariantId), item.Quantity))
            .ToList();
    }

    private ConflictException CheckoutConflict()
    {
        logger.LogWarning("Guest checkout gave up after {Attempts} conflicting attempts", ConcurrencyRetry.MaxAttempts);
        return new ConflictException(ErrorCodes.CheckoutConflict, "Your order could not be placed right now. Please try again.");
    }

    private static NotFoundException OrderNotFound() => new(ErrorCodes.OrderNotFound, "This order was not found.");

    private static GuestPlaceOrderRequest Normalize(GuestPlaceOrderRequest request) =>
        new(
            request.ShippingName?.Trim() ?? string.Empty,
            request.ShippingPhone?.Trim() ?? string.Empty,
            request.GovernorateId,
            request.AddressLine?.Trim() ?? string.Empty,
            string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            request.Items);
}
