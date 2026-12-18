namespace Prychal.Api.Contracts;

public sealed record Credentials(string? Username, string? Password);
public sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);
public sealed record BlockUserRequest(string? Reason);
public sealed record UserResponse(Guid Id, string Username, string Role, DateTimeOffset CreatedAt,
    int Deals, int? Rate, bool Online, bool Blocked, string? BlockReason);
public sealed record AdminUserResponse(Guid Id, string Username, string Role, DateTimeOffset CreatedAt,
    int Deals, int? Rate, bool Online, bool Blocked, string? BlockReason, int ActiveAds);
public sealed record AuthResponse(string Token, UserResponse User);
public sealed record ErrorResponse(string Message);
