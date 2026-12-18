namespace Store.Application.Products.Responses;

/// <summary>One product in the list (FR-038). <see cref="CompareAtPrice"/> is the price before discount, or null.</summary>
public sealed record ProductListItemResponse(
    int Id,
    string Name,
    string Slug,
    decimal Price,
    decimal? CompareAtPrice,
    string CategoryName,
    bool IsFeatured,
    string? MainImageUrl,
    IReadOnlyList<ColorSummaryResponse> Colors,
    bool InStock);
