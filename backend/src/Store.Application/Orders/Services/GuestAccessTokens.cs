using System.Buffers.Text;
using System.Security.Cryptography;

namespace Store.Application.Orders.Services;

/// <summary>
/// The secret that lets a guest read their order: 256 random bits as Base64Url (43 URL-safe
/// characters, no padding), so it can be put in a link as is.
/// </summary>
public static class GuestAccessTokens
{
    public const int ByteCount = 32;

    /// <summary>Longest value accepted on lookup (the column size); anything longer is not a token.</summary>
    public const int MaxLength = 64;

    public static string Create() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(ByteCount));
}
