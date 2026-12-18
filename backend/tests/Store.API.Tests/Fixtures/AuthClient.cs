using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;

namespace Store.API.Tests.Fixtures;

/// <summary>Test-local shapes of the auth responses (contracts/api.md "Auth").</summary>
public sealed record UserBody(int Id, string FullName, string? Email, string Phone, string Role);

public sealed record AuthBody(
    string AccessToken,
    DateTime AccessTokenExpiresAt,
    string RefreshToken,
    DateTime RefreshTokenExpiresAt,
    UserBody User);

public static class AuthClient
{
    public const string ValidPassword = "Valid#Pass1";

    /// <summary>Phones of the seed accounts (AccountSeedData); they log in with these.</summary>
    public const string AdminPhone = "01000000001";
    public const string CustomerPhone = "01000000002";

    public static string UniqueEmail(string prefix = "user") => $"{prefix}.{Guid.NewGuid():N}@store.local";

    /// <summary>An 11-digit Egyptian-style mobile number no other test uses (phone is unique per account).</summary>
    public static string UniquePhone() => "01" + RandomNumberGenerator.GetInt32(0, 1_000_000_000).ToString("D9");

    /// <summary>A registration body; email is optional and omitted (null) unless given.</summary>
    public static object Registration(string phone, string? email = null, string password = ValidPassword) => new
    {
        fullName = "Test Customer",
        phone,
        email,
        password
    };

    public static Task<HttpResponseMessage> RegisterAsync(this HttpClient client, object body) =>
        client.PostAsJsonAsync("/api/auth/register", body);

    public static Task<HttpResponseMessage> LoginAsync(this HttpClient client, string phone, string password) =>
        client.PostAsJsonAsync("/api/auth/login", new { phone, password });

    public static Task<HttpResponseMessage> RefreshAsync(this HttpClient client, string refreshToken) =>
        client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken });

    public static Task<HttpResponseMessage> LogoutAsync(this HttpClient client, string refreshToken) =>
        client.PostAsJsonAsync("/api/auth/logout", new { refreshToken });

    public static async Task<AuthBody> RefreshOkAsync(this HttpClient client, string refreshToken)
    {
        var response = await client.RefreshAsync(refreshToken);
        response.EnsureSuccessStatusCode();
        return await response.ReadJsonAsync<AuthBody>();
    }

    public static async Task<AuthBody> LoginOkAsync(this HttpClient client, string phone, string password = ValidPassword)
    {
        var response = await client.LoginAsync(phone, password);
        response.EnsureSuccessStatusCode();
        return await response.ReadJsonAsync<AuthBody>();
    }

    public static async Task<AuthBody> RegisterNewCustomerAsync(this HttpClient client, string? phone = null, string? email = null)
    {
        var response = await client.RegisterAsync(Registration(phone ?? UniquePhone(), email));
        response.EnsureSuccessStatusCode();
        return await response.ReadJsonAsync<AuthBody>();
    }

    public static Task<HttpResponseMessage> GetMeAsync(this HttpClient client, string? accessToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }

        return client.SendAsync(request);
    }

    /// <summary>Same SHA-256 uppercase hex the API stores (research R4).</summary>
    public static string HashToken(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
