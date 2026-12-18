using Store.Application.Auth.Responses;
using Store.Application.Common.Security;
using Store.Domain.Enums;

namespace Store.Application.Auth.Services;

/// <summary>Builds the login/registration/refresh body from a new refresh token and a fresh access token.</summary>
internal static class AuthResponses
{
    public static AuthResponse Create(ITokenService tokenService, AuthUser user, IssuedRefreshToken refreshToken)
    {
        var accessToken = tokenService.CreateAccessToken(user.Id, user.Phone, user.Role);
        return new AuthResponse(
            accessToken.Token,
            accessToken.ExpiresAt,
            refreshToken.Token,
            refreshToken.ExpiresAt,
            new UserResponse(user.Id, user.FullName, user.Email, user.Phone, user.Role.ToString()));
    }
}

/// <summary>The account fields an auth response carries.</summary>
internal sealed record AuthUser(int Id, string FullName, string? Email, string Phone, Role Role);
