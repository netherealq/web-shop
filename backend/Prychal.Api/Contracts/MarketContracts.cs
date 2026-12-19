namespace Prychal.Api.Contracts;

public sealed record CreateAdRequest(string Side, string Asset, string Fiat, decimal Price,
    decimal Amount, decimal MinLimit, decimal MaxLimit, string[] PaymentMethods, string? Terms);
public sealed record SetAdStatusRequest(string Status);
public sealed record AdAuthorResponse(int Deals, int? Rate, bool Online);
public sealed record AdResponse(Guid Id, Guid UserId, string Username, string Side, string Asset,
    string Fiat, decimal Price, decimal Amount, decimal MinLimit, decimal MaxLimit, string[] PaymentMethods,
    string Terms, string Status, DateTimeOffset CreatedAt, AdAuthorResponse? Author = null);

public sealed record CreateDealRequest(Guid AdId, decimal AmountFiat, string? PaymentMethod);
public sealed record DisputeRequest(string? Reason);
public sealed record ResolveDisputeRequest(string? Resolution, string? Comment);
public sealed record DisputeResponse(Guid OpenedBy, string Reason, DateTimeOffset OpenedAt,
    string? Resolution, string? Comment, DateTimeOffset? ResolvedAt);
public sealed record DealResponse(Guid Id, Guid AdId, Guid BuyerId, string BuyerName, Guid SellerId,
    string SellerName, string Asset, string Fiat, decimal Price, decimal AmountFiat, decimal AmountCrypto,
    string PaymentMethod, string Status, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt, DisputeResponse? Dispute);
public sealed record SendMessageRequest(string? Text);
public sealed record MessageResponse(Guid Id, Guid DealId, Guid? AuthorId, string? AuthorName,
    bool System, string Text, DateTimeOffset CreatedAt);

public sealed record VolumeResponse(string Fiat, decimal Amount, int Deals);
public sealed record DailyResponse(string Date, int Deals);
public sealed record AdminStatsResponse(int Users, int BlockedUsers, int ActiveAds, int ActiveDeals,
    int OpenDisputes, int CompletedDeals, VolumeResponse[] Volume, DailyResponse[] Daily);
