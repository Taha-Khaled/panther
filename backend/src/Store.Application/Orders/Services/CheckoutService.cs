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
/// Cash-on-delivery checkout of the customer's server cart (FR-014–FR-020, research R5). The
/// shipping fee is the chosen governorate's current fee. Each attempt re-reads the cart and stock,
/// deducts stock through the domain, creates the Pending order and empties the cart in one
/// transaction. Every variant UPDATE carries the variant's rowversion, so a competing checkout makes
/// this attempt fail as a whole and the next attempt sees the real stock: the store never oversells.
/// </summary>
public sealed class CheckoutService(
    IAppDbContext db,
    IOrderNumberGenerator orderNumbers,
    IValidator<PlaceOrderRequest> validator,
    TimeProvider timeProvider,
    ILogger<CheckoutService> logger)
{
    public async Task<OrderDetailsResponse> CheckoutAsync(
        int userId,
        PlaceOrderRequest request,
        CancellationToken cancellationToken = default)
    {
        var normalized = Normalize(request);
        await validator.ValidateOrThrowAsync(normalized, cancellationToken);
        var governorate = await CheckoutLines.GetGovernorateAsync(db, normalized.GovernorateId, cancellationToken);
        var shipping = CheckoutLines.ToShipping(normalized, governorate);

        var attempt = 0;
        var order = await ConcurrencyRetry.RunAsync(
            db,
            token => PlaceOnceAsync(userId, shipping, governorate.ShippingFee, ++attempt, token),
            () => CheckoutConflict(userId),
            cancellationToken);

        return OrderMapping.ToDetails(order);
    }

    /// <summary>One attempt; runs inside the transaction opened by <see cref="ConcurrencyRetry"/>.</summary>
    private async Task<Order> PlaceOnceAsync(
        int userId,
        ShippingDetails shipping,
        decimal shippingFee,
        int attempt,
        CancellationToken cancellationToken)
    {
        var cart = await LoadCartAsync(userId, cancellationToken);
        if (cart.Count == 0)
        {
            throw new BadRequestException(ErrorCodes.CartEmpty, "Your cart is empty.");
        }

        var lines = cart.Select(line => new CheckoutLine(line.Id, line.ProductVariantId, line.ProductVariant, line.Quantity)).ToList();
        EnsureAllAvailable(userId, lines);
        var items = lines.Select(CheckoutLines.Purchase).ToList();

        var orderNumber = await orderNumbers.NextAsync(cancellationToken);
        var order = Order.CreatePending(
            orderNumber,
            userId,
            shipping,
            items,
            shippingFee,
            timeProvider.GetUtcNow().UtcDateTime);

        db.Orders.Add(order);
        db.CartItems.RemoveRange(cart);
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Order {OrderNumber} placed by user {UserId} ({LineCount} lines, governorate {GovernorateId}, attempt {Attempt})",
            order.OrderNumber,
            userId,
            items.Count,
            shipping.GovernorateId,
            attempt);
        return order;
    }

    /// <summary>The customer's cart lines, tracked, with what the stock check and the snapshots need.</summary>
    private Task<List<CartItem>> LoadCartAsync(int userId, CancellationToken cancellationToken) =>
        db.CartItems
            .Include(line => line.ProductVariant).ThenInclude(variant => variant.Product)
            .Include(line => line.ProductVariant).ThenInclude(variant => variant.Color)
            .Include(line => line.ProductVariant).ThenInclude(variant => variant.Size)
            .Where(line => line.UserId == userId)
            .OrderBy(line => line.AddedAt)
            .ThenBy(line => line.Id)
            .ToListAsync(cancellationToken);

    /// <summary>FR-016: nothing is created when any line is no longer purchasable as it stands.</summary>
    private void EnsureAllAvailable(int userId, List<CheckoutLine> lines)
    {
        var changed = CheckoutLines.FindChanged(lines);
        if (changed.Count == 0)
        {
            return;
        }

        logger.LogInformation("Checkout of user {UserId} refused: {ChangedCount} cart lines changed", userId, changed.Count);
        throw CheckoutLines.CartChanged(changed);
    }

    private ConflictException CheckoutConflict(int userId)
    {
        logger.LogWarning(
            "Checkout of user {UserId} gave up after {Attempts} conflicting attempts",
            userId,
            ConcurrencyRetry.MaxAttempts);
        return new ConflictException(ErrorCodes.CheckoutConflict, "Your order could not be placed right now. Please try again.");
    }

    private static PlaceOrderRequest Normalize(PlaceOrderRequest request) =>
        new(
            request.ShippingName?.Trim() ?? string.Empty,
            request.ShippingPhone?.Trim() ?? string.Empty,
            request.GovernorateId,
            request.AddressLine?.Trim() ?? string.Empty,
            string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim());
}
