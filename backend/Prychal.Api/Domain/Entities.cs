using System.Text.Json.Serialization;

namespace Prychal.Api.Domain;

public static class Roles
{
    public const string User = "user";
    public const string Admin = "admin";
}

public static class AdStatuses
{
    public const string Active = "active";
    public const string Closed = "closed";
}

public static class DealStatuses
{
    public const string Created = "created";
    public const string Paid = "paid";
    public const string Released = "released";
    public const string Cancelled = "cancelled";
    public const string Disputed = "disputed";
    public static readonly string[] Active = [Created, Paid, Disputed];
}

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Username { get; set; } = "";
    [JsonIgnore] public string NormalizedUsername { get; set; } = "";
    [JsonIgnore] public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.User;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastSeenAt { get; set; }
    public bool Blocked { get; set; }
    public string? BlockReason { get; set; }
}

public class AuthSession
{
    [JsonIgnore] public string TokenHash { get; set; } = "";
    public Guid UserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAt { get; set; }
}

public class Ad
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public string Side { get; set; } = "";
    public string Asset { get; set; } = "";
    public string Fiat { get; set; } = "";
    public decimal Price { get; set; }
    public decimal Amount { get; set; }
    public decimal MinLimit { get; set; }
    public decimal MaxLimit { get; set; }
    public string[] PaymentMethods { get; set; } = [];
    public string Terms { get; set; } = "";
    public string Status { get; set; } = AdStatuses.Active;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAt { get; set; }
    [JsonIgnore] public Guid Revision { get; set; } = Guid.NewGuid();
}

public class Deal
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid AdId { get; set; }
    public Guid BuyerId { get; set; }
    public Guid SellerId { get; set; }
    public string Asset { get; set; } = "";
    public string Fiat { get; set; } = "";
    public decimal Price { get; set; }
    public decimal AmountFiat { get; set; }
    public decimal AmountCrypto { get; set; }
    public string PaymentMethod { get; set; } = "";
    public string Status { get; set; } = DealStatuses.Created;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAt { get; set; }
    [JsonIgnore] public Guid Revision { get; set; } = Guid.NewGuid();
}

public class Dispute
{
    public Guid DealId { get; set; }
    public Guid OpenedBy { get; set; }
    public string Reason { get; set; } = "";
    public DateTimeOffset OpenedAt { get; set; } = DateTimeOffset.UtcNow;
    public string? Resolution { get; set; }
    public string? Comment { get; set; }
    public DateTimeOffset? ResolvedAt { get; set; }
}

public class Message
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid DealId { get; set; }
    public Guid? AuthorId { get; set; }
    public bool System { get; set; }
    public string Text { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
