namespace Store.Application.Auth.Requests;

/// <summary>Registration body. <see cref="Email"/> is optional: null or blank means none.</summary>
public sealed record RegisterRequest(string FullName, string Phone, string? Email, string Password);
