using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>US3-3/5/6 / AC 2, 3, 12: login by phone number with the seeded and registered accounts (FR-014, FR-015, FR-018).</summary>
public class LoginTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Theory]
    [InlineData(AuthClient.CustomerPhone, StoreApiFactory.CustomerPassword, "customer@store.local", "Demo Customer", "Customer")]
    [InlineData(AuthClient.AdminPhone, StoreApiFactory.AdminPassword, "admin@store.local", "Store Admin", "Admin")]
    public async Task SeededAccounts_LogInWithTheirPhoneAndSeededPassword(
        string phone, string password, string email, string fullName, string role)
    {
        var response = await _client.LoginAsync(phone, password);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var auth = await response.ReadJsonAsync<AuthBody>();
        auth.AccessToken.ShouldNotBeNullOrWhiteSpace();
        auth.RefreshToken.ShouldNotBeNullOrWhiteSpace();
        auth.User.Phone.ShouldBe(phone);
        auth.User.Email.ShouldBe(email);
        auth.User.FullName.ShouldBe(fullName);
        auth.User.Role.ShouldBe(role);
    }

    [Fact]
    public async Task Phone_IsMatchedIgnoringSurroundingSpaces()
    {
        var response = await _client.LoginAsync($"  {AuthClient.CustomerPhone} ", StoreApiFactory.CustomerPassword);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Email_CannotBeUsedToLogIn()
    {
        var response = await _client.LoginAsync("customer@store.local", StoreApiFactory.CustomerPassword);

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await response.ReadErrorAsync()).Code.ShouldBe("invalidCredentials");
    }

    [Fact]
    public async Task RegisteredCustomerWithoutEmail_CanLogInByPhone()
    {
        var phone = AuthClient.UniquePhone();
        await _client.RegisterNewCustomerAsync(phone);

        var response = await _client.LoginAsync(phone, AuthClient.ValidPassword);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var auth = await response.ReadJsonAsync<AuthBody>();
        auth.User.Phone.ShouldBe(phone);
        auth.User.Email.ShouldBeNull();
    }

    [Fact]
    public async Task WrongPasswordAndUnknownPhone_ReturnTheSameResponse()
    {
        var wrongPassword = await _client.LoginAsync(AuthClient.CustomerPhone, "Wrong#Pass1");
        var unknownPhone = await _client.LoginAsync(AuthClient.UniquePhone(), "Wrong#Pass1");

        wrongPassword.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        unknownPhone.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        var wrongPasswordBody = await wrongPassword.Content.ReadAsStringAsync();
        (await unknownPhone.Content.ReadAsStringAsync()).ShouldBe(wrongPasswordBody);
        var error = await wrongPassword.ReadErrorAsync();
        error.Code.ShouldBe("invalidCredentials");
        error.Message.ShouldBe("Invalid phone number or password.");
    }

    [Fact]
    public async Task EmptyFields_Return400ForBoth()
    {
        var response = await _client.LoginAsync("", "");

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys.ShouldBe(["phone", "password"], ignoreOrder: true);
    }

    [Fact]
    public async Task ShortPassword_IsStillCheckedNotRejectedByRegistrationRules()
    {
        var response = await _client.LoginAsync(AuthClient.CustomerPhone, "x");

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task PasswordLongerThan128_Returns400()
    {
        var response = await _client.LoginAsync(AuthClient.CustomerPhone, new string('a', 129));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys.ShouldBe(["password"]);
    }

    [Fact]
    public async Task PasswordOf128_IsChecked()
    {
        var response = await _client.LoginAsync(AuthClient.CustomerPhone, new string('a', 128));

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await response.ReadErrorAsync()).Code.ShouldBe("invalidCredentials");
    }

    [Fact]
    public async Task Login_NeverSetsCookies()
    {
        var response = await _client.LoginAsync(AuthClient.CustomerPhone, StoreApiFactory.CustomerPassword);

        response.Headers.Contains("Set-Cookie").ShouldBeFalse();
    }

    [Fact]
    public async Task EachLogin_CreatesASeparateRefreshToken()
    {
        var first = await (await _client.LoginAsync(AuthClient.CustomerPhone, StoreApiFactory.CustomerPassword)).ReadJsonAsync<AuthBody>();
        var second = await (await _client.LoginAsync(AuthClient.CustomerPhone, StoreApiFactory.CustomerPassword)).ReadJsonAsync<AuthBody>();

        second.RefreshToken.ShouldNotBe(first.RefreshToken);
    }
}
