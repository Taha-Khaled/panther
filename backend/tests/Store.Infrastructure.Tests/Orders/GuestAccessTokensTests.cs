using Shouldly;
using Store.Application.Orders.Services;
using Store.Domain.Entities;

namespace Store.Infrastructure.Tests.Orders;

public class GuestAccessTokensTests
{
    [Fact]
    public void Create_Returns43UrlSafeCharacters()
    {
        var token = GuestAccessTokens.Create();

        token.Length.ShouldBe(43);
        token.Length.ShouldBeGreaterThanOrEqualTo(Order.MinGuestAccessTokenLength);
        token.Length.ShouldBeLessThanOrEqualTo(GuestAccessTokens.MaxLength);
        token.ShouldAllBe(character => char.IsAsciiLetterOrDigit(character) || character == '-' || character == '_');
    }

    [Fact]
    public void Create_ReturnsADifferentTokenEachTime()
    {
        var tokens = Enumerable.Range(0, 100).Select(_ => GuestAccessTokens.Create()).ToHashSet();

        tokens.Count.ShouldBe(100);
    }
}
