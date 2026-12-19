namespace Store.Application.Governorates.Requests;

/// <summary>The admin's new shipping fee for one governorate. Null when the field is missing.</summary>
public sealed record UpdateGovernorateRequest(decimal? ShippingFee);
