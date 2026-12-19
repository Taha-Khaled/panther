namespace Store.Domain.Entities;

/// <summary>
/// One of Egypt's governorates, the delivery area chosen at checkout. Its shipping fee is copied
/// onto each new order, so changing it never changes existing orders. The list is seeded by the
/// migration; only the fee is edited by the admin.
/// </summary>
public class Governorate
{
    public Governorate(string nameEn, string nameAr, decimal shippingFee, int displayOrder)
    {
        if (string.IsNullOrWhiteSpace(nameEn) || string.IsNullOrWhiteSpace(nameAr))
        {
            throw new DomainException("A governorate needs an English and an Arabic name.");
        }

        EnsureValidFee(shippingFee);
        NameEn = nameEn;
        NameAr = nameAr;
        ShippingFee = shippingFee;
        DisplayOrder = displayOrder;
    }

    public int Id { get; private set; }
    public string NameEn { get; private set; }
    public string NameAr { get; private set; }
    public decimal ShippingFee { get; private set; }
    public int DisplayOrder { get; private set; }

    /// <summary>Sets the fee charged on new orders to this governorate.</summary>
    public void ChangeShippingFee(decimal shippingFee)
    {
        EnsureValidFee(shippingFee);
        ShippingFee = shippingFee;
    }

    private static void EnsureValidFee(decimal shippingFee)
    {
        if (shippingFee < 0)
        {
            throw new DomainException("The shipping fee cannot be negative.");
        }
    }
}
