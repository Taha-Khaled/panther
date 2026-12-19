namespace Store.Application.Governorates.Responses;

/// <summary>A delivery governorate and the shipping fee charged on new orders to it.</summary>
public sealed record GovernorateResponse(int Id, string NameEn, string NameAr, decimal ShippingFee);
