namespace Store.Application.Products.Services;

/// <summary>Upload size limits (spec FR-018, research R9).</summary>
public static class ImageLimits
{
    /// <summary>Largest accepted image: 10 MiB (10,485,760 bytes).</summary>
    public const long MaxBytes = 10L * 1024 * 1024;

    /// <summary>Request and multipart limit: the image plus room for the form's other fields and headers.</summary>
    public const long RequestLimitBytes = MaxBytes + (64 * 1024);
}
