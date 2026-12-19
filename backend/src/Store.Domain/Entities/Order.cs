using Store.Domain.Enums;

namespace Store.Domain.Entities;

public class Order
{
    /// <summary>The only transition table: allowed next statuses; Delivered and Cancelled are final.</summary>
    private static readonly IReadOnlyDictionary<OrderStatus, OrderStatus[]> Transitions =
        new Dictionary<OrderStatus, OrderStatus[]>
        {
            [OrderStatus.Pending] = [OrderStatus.Confirmed, OrderStatus.Cancelled],
            [OrderStatus.Confirmed] = [OrderStatus.Shipped, OrderStatus.Cancelled],
            [OrderStatus.Shipped] = [OrderStatus.Delivered]
        };

    private readonly List<OrderItem> _items = [];

    private Order()
    {
    }

    /// <summary>Shortest accepted guest access token (a 256-bit random value is 43 Base64Url characters).</summary>
    public const int MinGuestAccessTokenLength = 32;

    public int Id { get; private set; }
    public string OrderNumber { get; private set; } = null!;

    /// <summary>The customer who placed the order; null for a guest order.</summary>
    public int? UserId { get; private set; }

    /// <summary>
    /// Secret that lets a guest read their order without an account; null for a customer order.
    /// Exactly one of <see cref="UserId"/> and this token is set.
    /// </summary>
    public string? GuestAccessToken { get; private set; }

    /// <summary>The delivery governorate; null for orders placed before governorates existed.</summary>
    public int? GovernorateId { get; private set; }
    public OrderStatus Status { get; private set; }
    public decimal Subtotal { get; private set; }
    public decimal ShippingFee { get; private set; }
    public decimal Total { get; private set; }
    public string ShippingName { get; private set; } = null!;
    public string ShippingPhone { get; private set; } = null!;
    public string City { get; private set; } = null!;
    public string AddressLine { get; private set; } = null!;
    public string? Notes { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    /// <summary>Concurrency token: a status change made elsewhere makes a stale update fail (research R6).</summary>
    public byte[] RowVersion { get; private set; } = [];

    public User? User { get; private set; }
    public IReadOnlyCollection<OrderItem> Items => _items;

    /// <summary>True when the order was placed without an account.</summary>
    public bool IsGuest => UserId is null;

    /// <summary>
    /// The only way to create a new customer order: status Pending, subtotal and total computed
    /// from the item snapshots and the shipping fee, created = updated (data-model.md "Changed: Order").
    /// </summary>
    public static Order CreatePending(
        string orderNumber,
        int userId,
        ShippingDetails shipping,
        IReadOnlyCollection<OrderItem> items,
        decimal shippingFee,
        DateTime now) =>
        CreateNew(orderNumber, userId, null, shipping, items, shippingFee, now);

    /// <summary>
    /// A new Pending order placed without an account. The guest reads it back with
    /// <paramref name="guestAccessToken"/>, which must be at least <see cref="MinGuestAccessTokenLength"/> characters.
    /// </summary>
    public static Order CreateGuestPending(
        string orderNumber,
        string guestAccessToken,
        ShippingDetails shipping,
        IReadOnlyCollection<OrderItem> items,
        decimal shippingFee,
        DateTime now)
    {
        if (string.IsNullOrWhiteSpace(guestAccessToken) || guestAccessToken.Length < MinGuestAccessTokenLength)
        {
            throw new DomainException($"A guest order needs an access token of at least {MinGuestAccessTokenLength} characters.");
        }

        return CreateNew(orderNumber, null, guestAccessToken, shipping, items, shippingFee, now);
    }

    private static Order CreateNew(
        string orderNumber,
        int? userId,
        string? guestAccessToken,
        ShippingDetails shipping,
        IReadOnlyCollection<OrderItem> items,
        decimal shippingFee,
        DateTime now)
    {
        if (string.IsNullOrWhiteSpace(orderNumber))
        {
            throw new DomainException("An order needs an order number.");
        }

        if (items.Count == 0)
        {
            throw new DomainException("An order needs at least one item.");
        }

        if (shippingFee < 0)
        {
            throw new DomainException("The shipping fee cannot be negative.");
        }

        var subtotal = items.Sum(item => item.UnitPrice * item.Quantity);
        var order = Build(
            orderNumber,
            userId,
            OrderStatus.Pending,
            subtotal,
            shippingFee,
            subtotal + shippingFee,
            shipping.Name,
            shipping.Phone,
            shipping.City,
            shipping.AddressLine,
            shipping.Notes,
            now,
            items);
        order.GuestAccessToken = guestAccessToken;
        order.GovernorateId = shipping.GovernorateId;
        return order;
    }

    /// <summary>Pending → Confirmed.</summary>
    public void Confirm(DateTime now) => MoveTo(OrderStatus.Confirmed, now, "confirmed");

    /// <summary>Confirmed → Shipped.</summary>
    public void Ship(DateTime now) => MoveTo(OrderStatus.Shipped, now, "shipped");

    /// <summary>Shipped → Delivered.</summary>
    public void Deliver(DateTime now) => MoveTo(OrderStatus.Delivered, now, "delivered");

    /// <summary>
    /// Cancels a Pending or Confirmed order (domain rule). Whether a customer may cancel is decided
    /// by the application (Pending only).
    /// </summary>
    public void Cancel(DateTime now) => MoveTo(OrderStatus.Cancelled, now, "cancelled");

    /// <summary>The statuses this order may move to next (data-model.md "Order status transitions").</summary>
    public IReadOnlyList<OrderStatus> AllowedNextStatuses() => NextStatusesFrom(Status);

    /// <summary>The same table for an order that is not loaded as an entity (e.g. a projection).</summary>
    public static IReadOnlyList<OrderStatus> NextStatusesFrom(OrderStatus status) =>
        Transitions.TryGetValue(status, out var next) ? [.. next] : [];

    private void MoveTo(OrderStatus target, DateTime now, string verb)
    {
        if (!AllowedNextStatuses().Contains(target))
        {
            throw new DomainException($"An order in status {Status} cannot be {verb}.");
        }

        Status = target;
        UpdatedAt = now;
    }

    /// <summary>
    /// Creates an order that already happened (seed data or imported history), in any status.
    /// New customer orders use <see cref="CreatePending"/>.
    /// </summary>
    public static Order CreateHistorical(
        string orderNumber,
        int userId,
        OrderStatus status,
        decimal subtotal,
        decimal shippingFee,
        decimal total,
        string shippingName,
        string shippingPhone,
        string city,
        string addressLine,
        string? notes,
        DateTime createdAt,
        IEnumerable<OrderItem> items) =>
        Build(
            orderNumber,
            userId,
            status,
            subtotal,
            shippingFee,
            total,
            shippingName,
            shippingPhone,
            city,
            addressLine,
            notes,
            createdAt,
            items);

    private static Order Build(
        string orderNumber,
        int? userId,
        OrderStatus status,
        decimal subtotal,
        decimal shippingFee,
        decimal total,
        string shippingName,
        string shippingPhone,
        string city,
        string addressLine,
        string? notes,
        DateTime createdAt,
        IEnumerable<OrderItem> items)
    {
        var order = new Order
        {
            OrderNumber = orderNumber,
            UserId = userId,
            Status = status,
            Subtotal = subtotal,
            ShippingFee = shippingFee,
            Total = total,
            ShippingName = shippingName,
            ShippingPhone = shippingPhone,
            City = city,
            AddressLine = addressLine,
            Notes = notes,
            CreatedAt = createdAt,
            UpdatedAt = createdAt
        };
        order._items.AddRange(items);
        return order;
    }
}
