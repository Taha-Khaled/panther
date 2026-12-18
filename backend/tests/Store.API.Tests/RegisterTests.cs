using System.Net;
using Microsoft.EntityFrameworkCore;
using Shouldly;
using Store.API.Tests.Fixtures;
using Store.Domain.Enums;

namespace Store.API.Tests;

/// <summary>US3-1/2/7 / AC 1, 10: customer registration (FR-010–FR-013, FR-021). Phone is required and unique; email is optional.</summary>
public class RegisterTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private const string EmailDomain = "@store.local";

    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task ValidRegistrationWithoutEmail_Returns201WithWorkingTokens()
    {
        var phone = AuthClient.UniquePhone();

        var response = await _client.RegisterAsync(AuthClient.Registration(phone));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        response.Headers.Location!.OriginalString.ShouldBe("/api/auth/me");
        var auth = await response.ReadJsonAsync<AuthBody>();
        auth.User.Role.ShouldBe("Customer");
        auth.User.Phone.ShouldBe(phone);
        auth.User.Email.ShouldBeNull();
        auth.User.FullName.ShouldBe("Test Customer");
        auth.AccessToken.ShouldNotBeNullOrWhiteSpace();
        auth.RefreshToken.ShouldNotBeNullOrWhiteSpace();
        auth.AccessTokenExpiresAt.ShouldBe(factory.Time.GetUtcNow().UtcDateTime.AddMinutes(15));
        auth.RefreshTokenExpiresAt.ShouldBe(factory.Time.GetUtcNow().UtcDateTime.AddDays(7));

        var me = await _client.GetMeAsync(auth.AccessToken);
        me.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await me.ReadJsonAsync<UserBody>()).ShouldBe(auth.User);
    }

    [Fact]
    public async Task ValidRegistrationWithEmail_ReturnsTheLowercaseEmail()
    {
        var email = AuthClient.UniqueEmail("New.User").ToUpperInvariant();

        var response = await _client.RegisterAsync(AuthClient.Registration(AuthClient.UniquePhone(), email));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        (await response.ReadJsonAsync<AuthBody>()).User.Email.ShouldBe(email.ToLowerInvariant());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task BlankEmail_IsStoredAsNoEmail(string email)
    {
        var auth = await _client.RegisterNewCustomerAsync(email: email);

        auth.User.Email.ShouldBeNull();
        await using var context = factory.CreateDbContext();
        (await context.Users.SingleAsync(user => user.Id == auth.User.Id)).Email.ShouldBeNull();
    }

    [Fact]
    public async Task MissingEmailProperty_IsAccepted()
    {
        var response = await _client.RegisterAsync(new
        {
            fullName = "Test Customer",
            phone = AuthClient.UniquePhone(),
            password = AuthClient.ValidPassword
        });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Fact]
    public async Task SeveralCustomersWithoutEmail_CanRegister()
    {
        var first = await _client.RegisterNewCustomerAsync();
        var second = await _client.RegisterNewCustomerAsync();

        second.User.Id.ShouldNotBe(first.User.Id);
    }

    [Fact]
    public async Task ValidRegistration_StoresCustomerWithTrimmedPhoneLowercaseEmailAndHashedSecrets()
    {
        var phone = AuthClient.UniquePhone();
        var email = AuthClient.UniqueEmail("Mixed.Case");
        var auth = await _client.RegisterNewCustomerAsync($" {phone} ", email.ToUpperInvariant());

        await using var context = factory.CreateDbContext();
        var user = await context.Users.SingleAsync(candidate => candidate.Id == auth.User.Id);
        user.Phone.ShouldBe(phone);
        user.Email.ShouldBe(email.ToLowerInvariant());
        user.Role.ShouldBe(Role.Customer);
        user.PasswordHash.ShouldNotContain(AuthClient.ValidPassword);

        var token = await context.RefreshTokens.SingleAsync(candidate => candidate.UserId == user.Id);
        token.TokenHash.ShouldBe(AuthClient.HashToken(auth.RefreshToken));
        token.TokenHash.ShouldNotBe(auth.RefreshToken);
    }

    [Fact]
    public async Task SamePhone_Returns409PhoneAlreadyExists()
    {
        var phone = AuthClient.UniquePhone();
        await _client.RegisterNewCustomerAsync(phone);

        var response = await _client.RegisterAsync(AuthClient.Registration($" {phone} ", AuthClient.UniqueEmail()));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("phoneAlreadyExists");
        error.Message.ShouldBe("An account with this phone number already exists.");
    }

    [Fact]
    public async Task SeededPhone_Returns409PhoneAlreadyExists()
    {
        var response = await _client.RegisterAsync(AuthClient.Registration(AuthClient.CustomerPhone));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("phoneAlreadyExists");
    }

    [Fact]
    public async Task SameEmailInAnotherCase_Returns409EmailAlreadyExists()
    {
        var email = AuthClient.UniqueEmail("dup");
        await _client.RegisterNewCustomerAsync(email: email);

        var response = await _client.RegisterAsync(AuthClient.Registration(AuthClient.UniquePhone(), email.ToUpperInvariant()));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("emailAlreadyExists");
    }

    [Fact]
    public async Task SeededEmail_Returns409EmailAlreadyExists()
    {
        var response = await _client.RegisterAsync(AuthClient.Registration(AuthClient.UniquePhone(), "Customer@Store.Local"));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("emailAlreadyExists");
    }

    [Fact]
    public async Task PhoneAndEmailBothTaken_ReportsThePhone()
    {
        var response = await _client.RegisterAsync(AuthClient.Registration(AuthClient.CustomerPhone, "customer@store.local"));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.ReadErrorAsync()).Code.ShouldBe("phoneAlreadyExists");
    }

    [Fact]
    public async Task EmptyPhone_Returns400WithPhoneFieldError()
    {
        var response = await _client.RegisterAsync(AuthClient.Registration(""));

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("validationFailed");
        error.Errors.ShouldNotBeNull().Keys.ShouldBe(["phone"]);
    }

    [Fact]
    public async Task EmptyBodyObject_ReportsEveryRequiredField()
    {
        var response = await _client.RegisterAsync(new { });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys
            .ShouldBe(["fullName", "phone", "password"], ignoreOrder: true);
    }

    [Theory]
    [InlineData("fullName", "A", false)]
    [InlineData("fullName", "Ab", true)]
    [InlineData("fullName", "  Ab  ", true)]
    [InlineData("email", "not-an-email", false)]
    [InlineData("phone", "+201234567890", true)]
    [InlineData("phone", "01234567890", true)]
    [InlineData("phone", "+", false)]
    [InlineData("phone", "0123-456", false)]
    [InlineData("phone", "12+34", false)]
    [InlineData("phone", "٠١٢٣٤٥٦٧٨٩", false)]
    [InlineData("phone", "+٢٠١٠٠٠", false)]
    [InlineData("phone", "१२३४५६", false)]
    [InlineData("phone", "０１２３４", false)]
    [InlineData("password", "كلمةسرية١٢", true)]
    [InlineData("password", "abcdefg1", true)]
    [InlineData("password", "abcdef1", false)]
    [InlineData("password", "abcdefgh", false)]
    [InlineData("password", "12345678", false)]
    public async Task FieldRules_ForGivenValues(string field, string value, bool valid)
    {
        // Valid phones are made unique so a second run of the same value does not collide.
        await AssertRegistrationAsync(field, field == "phone" && valid ? UniqueVariantOf(value) : value, valid);
    }

    [Theory]
    [InlineData("fullName", 100, true)]
    [InlineData("fullName", 101, false)]
    [InlineData("email", 256, true)]
    [InlineData("email", 257, false)]
    [InlineData("phone", 20, true)]
    [InlineData("phone", 21, false)]
    [InlineData("password", 128, true)]
    [InlineData("password", 129, false)]
    public async Task FieldRules_AtLengthLimits(string field, int length, bool valid)
    {
        var value = field switch
        {
            "email" => Guid.NewGuid().ToString("N") + new string('a', length - 32 - EmailDomain.Length) + EmailDomain,
            "phone" => AuthClient.UniquePhone() + new string('1', length - 11),
            "password" => new string('a', length - 1) + "1",
            _ => new string('a', length)
        };

        await AssertRegistrationAsync(field, value, valid);
    }

    [Fact]
    public async Task InvalidRequest_NeverEchoesThePassword()
    {
        var response = await _client.RegisterAsync(new
        {
            fullName = "A",
            phone = AuthClient.UniquePhone(),
            email = (string?)null,
            password = "Secret#Value9"
        });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.Content.ReadAsStringAsync()).ShouldNotContain("Secret#Value9");
    }

    private async Task AssertRegistrationAsync(string field, string value, bool valid)
    {
        var response = await _client.RegisterAsync(Body(field, value));

        if (valid)
        {
            response.StatusCode.ShouldBe(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
            return;
        }

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.ReadErrorAsync()).Errors.ShouldNotBeNull().Keys.ShouldBe([field]);
    }

    /// <summary>Keeps the format of a valid phone (leading + or 0) but swaps its last digits for unique ones.</summary>
    private static string UniqueVariantOf(string phone) => phone[..^9] + AuthClient.UniquePhone()[2..];

    private static object Body(string field, string value) => new
    {
        fullName = field == "fullName" ? value : "Test Customer",
        phone = field == "phone" ? value : AuthClient.UniquePhone(),
        email = field == "email" ? value : null,
        password = field == "password" ? value : AuthClient.ValidPassword
    };
}
