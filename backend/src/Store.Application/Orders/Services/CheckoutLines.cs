using Microsoft.EntityFrameworkCore;
using Store.Application.Cart.Responses;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Orders.Requests;
using Store.Domain;
using Store.Domain.Entities;
using ValidationException = Store.Application.Common.Errors.ValidationException;

namespace Store.Application.Orders.Services;

/// <summary>
/// One line to buy at checkout: a server cart line (<see cref="ItemId"/> set) or a guest line
/// (<see cref="ItemId"/> null). <see cref="Variant"/> is null when a guest sent an unknown variant.
/// </summary>
public sealed record CheckoutLine(int? ItemId, int VariantId, ProductVariant? Variant, int Quantity);

/// <summary>
/// The rules shared by the customer and the guest checkout (FR-016, research R1, R7): the
/// governorate lookup, the availability check, the stock deduction and the <c>cartChanged</c> error.
/// </summary>
public static class CheckoutLines
{
    public const string UnknownGovernorateMessage = "Choose a governorate from the list.";
    public const string CartChangedMessage = "Some items in your cart changed. Review your cart and try again.";

    /// <summary>The chosen governorate (its current fee is copied onto the order), else 400 on <c>governorateId</c>.</summary>
    public static async Task<Governorate> GetGovernorateAsync(IAppDbContext db, int governorateId, CancellationToken cancellationToken) =>
        await db.Governorates.AsNoTracking().SingleOrDefaultAsync(governorate => governorate.Id == governorateId, cancellationToken)
        ?? throw ValidationException.ForField("governorateId", UnknownGovernorateMessage);

    /// <summary>The order's shipping snapshot: the city stored on the order is the governorate's Arabic name.</summary>
    public static ShippingDetails ToShipping(IShippingRequest request, Governorate governorate) =>
        new(request.ShippingName, request.ShippingPhone, governorate.NameAr, request.AddressLine, request.Notes, governorate.Id);

    /// <summary>Same rules as the cart's SQL status (research R7), on loaded data. An unknown variant is unavailable.</summary>
    public static CartItemStatus StatusOf(CheckoutLine line)
    {
        var variant = line.Variant;
        if (variant is null || !variant.Product.IsActive)
        {
            return CartItemStatus.Unavailable;
        }

        if (variant.Stock == 0)
        {
            return CartItemStatus.OutOfStock;
        }

        return variant.Stock < line.Quantity ? CartItemStatus.QuantityReduced : CartItemStatus.Available;
    }

    /// <summary>The lines that cannot be bought as they stand, with their status; empty when all can.</summary>
    public static List<(CheckoutLine Line, CartItemStatus Status)> FindChanged(IEnumerable<CheckoutLine> lines) =>
        lines
            .Select(line => (Line: line, Status: StatusOf(line)))
            .Where(entry => entry.Status != CartItemStatus.Available)
            .ToList();

    /// <summary>Deducts the line's stock and snapshots the current catalog data for the order.</summary>
    public static OrderItem Purchase(CheckoutLine line)
    {
        var variant = line.Variant ?? throw CartChanged([(line, CartItemStatus.Unavailable)]);
        try
        {
            variant.Deduct(line.Quantity);
        }
        catch (DomainException)
        {
            // Backstop (research R1): the availability check normally reports this first.
            throw CartChanged([(line, CartItemStatus.QuantityReduced)]);
        }

        return new OrderItem(
            variant.Id,
            variant.Product.Name,
            variant.Color.Name,
            variant.Size.Name,
            variant.Product.Price,
            line.Quantity);
    }

    /// <summary>
    /// 409 <c>cartChanged</c>; <c>details.items</c> lists each changed line with its cart item id
    /// (null for a guest line), variant id, status and the quantity that can still be bought.
    /// </summary>
    public static ConflictException CartChanged(IEnumerable<(CheckoutLine Line, CartItemStatus Status)> changed) =>
        new(
            ErrorCodes.CartChanged,
            CartChangedMessage,
            new
            {
                items = changed.Select(entry => new
                {
                    itemId = entry.Line.ItemId,
                    variantId = entry.Line.VariantId,
                    status = entry.Status,
                    maxQuantity = MaxQuantityOf(entry.Line)
                }).ToList()
            });

    private static int MaxQuantityOf(CheckoutLine line) =>
        line.Variant is null ? 0 : Math.Min(line.Variant.Stock, StoreLimits.MaxQuantityPerVariant);
}
