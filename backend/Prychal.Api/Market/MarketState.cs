using Microsoft.EntityFrameworkCore;
using Npgsql;
using Prychal.Api.Auth;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;

namespace Prychal.Api.Market;

public sealed class MarketState(AppDbContext db)
{
    public const int MaxAds = 10;
    public const int MaxDeals = 5;
    public static readonly string[] Assets = ["USDT", "BTC", "ETH"];
    public static readonly string[] Fiats = ["UAH", "USD", "EUR"];
    public static readonly string[] Payments = ["Monobank", "ПриватБанк", "Wise", "SEPA", "Revolut"];
    public static readonly string[] Sides = ["buy", "sell"];

    public static bool ValidNumber(decimal n, int scale) =>
        n is > 0 and <= 1_000_000_000m && Math.Round(n, scale) == n;

    public static bool IsConflict(Exception e) => e is DbUpdateConcurrencyException ||
        e is PostgresException { SqlState: "40001" or "40P01" } ||
        e.InnerException is PostgresException { SqlState: "40001" or "40P01" };

    public static Task LockAsync(AppDbContext db, CancellationToken ct) =>
        db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(284237189, 1)", ct);

    public static IQueryable<Deal> Party(IQueryable<Deal> query, Guid id) =>
        query.Where(d => d.BuyerId == id || d.SellerId == id);

    public IQueryable<Ad> VisibleAds => db.Ads.Where(a => a.DeletedAt == null);

    public async Task<AdResponse[]> AdsAsync(IQueryable<Ad> query, CancellationToken ct)
    {
        var rows = await (from a in query
                          join u in db.Users.AsNoTracking() on a.UserId equals u.Id
                          orderby a.CreatedAt descending, a.Id
                          select new
                          {
                              Ad = a, User = u,
                              Released = db.Deals.Count(d => d.Status == DealStatuses.Released &&
                                  (d.BuyerId == u.Id || d.SellerId == u.Id)),
                              Cancelled = db.Deals.Count(d => d.Status == DealStatuses.Cancelled &&
                                  (d.BuyerId == u.Id || d.SellerId == u.Id))
                          }).AsNoTracking().ToListAsync(ct);
        return rows.Select(row =>
        {
            var u = UserProfiles.ToResponse(row.User, row.Released, row.Cancelled);
            var a = row.Ad;
            return new AdResponse(a.Id, a.UserId, u.Username, a.Side, a.Asset, a.Fiat, a.Price, a.Amount,
                a.MinLimit, a.MaxLimit, a.PaymentMethods, a.Terms, a.Status, a.CreatedAt,
                new AdAuthorResponse(u.Deals, u.Rate, u.Online));
        }).ToArray();
    }

    public async Task<DealResponse[]> DealsAsync(IQueryable<Deal> query, CancellationToken ct)
    {
        var rows = await (from d in query
                          join buyer in db.Users on d.BuyerId equals buyer.Id
                          join seller in db.Users on d.SellerId equals seller.Id
                          join dispute in db.Disputes on d.Id equals dispute.DealId into disputes
                          from p in disputes.DefaultIfEmpty()
                          orderby d.CreatedAt descending, d.Id
                          select new { Deal = d, Buyer = buyer.Username, Seller = seller.Username, Dispute = p })
                          .AsNoTracking().ToListAsync(ct);
        return rows.Select(row =>
        {
            var d = row.Deal;
            var p = row.Dispute;
            return new DealResponse(d.Id, d.AdId, d.BuyerId, row.Buyer, d.SellerId, row.Seller,
                d.Asset, d.Fiat, d.Price, d.AmountFiat, d.AmountCrypto, d.PaymentMethod, d.Status,
                d.CreatedAt, d.ExpiresAt, p is null ? null : new DisputeResponse(p.OpenedBy, p.Reason,
                    p.OpenedAt, p.Resolution, p.Comment, p.ResolvedAt));
        }).ToArray();
    }

    public void AddSystem(Guid dealId, string text, DateTimeOffset now) =>
        db.Messages.Add(new Message { DealId = dealId, System = true, Text = text, CreatedAt = now });

    public async Task ReturnStockAsync(Deal deal, CancellationToken ct)
    {
        var ad = await db.Ads.FindAsync([deal.AdId], ct);
        if (ad is null) throw new InvalidOperationException("Deal ad is missing.");
        ad.Amount += deal.AmountCrypto;
    }

    private IQueryable<Deal> Expired(DateTimeOffset now) =>
        db.Deals.Where(d => d.Status == DealStatuses.Created && d.ExpiresAt <= now);

    public async Task ExpireLockedAsync(DateTimeOffset now, CancellationToken ct)
    {
        var expired = await Expired(now).OrderBy(d => d.Id).ToListAsync(ct);
        foreach (var deal in expired)
        {
            deal.Status = DealStatuses.Cancelled;
            await ReturnStockAsync(deal, ct);
            AddSystem(deal.Id, "Час на оплату вичерпано. Угоду скасовано.", now);
        }
        if (expired.Count != 0)
        {
            await db.SaveChangesAsync(ct);
            db.ChangeTracker.Clear();
        }
    }

    public async Task RefreshAsync(CancellationToken ct)
    {
        if (!await Expired(DateTimeOffset.UtcNow).AnyAsync(ct)) return;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await LockAsync(db, ct);
        await ExpireLockedAsync(DateTimeOffset.UtcNow, ct);
        await tx.CommitAsync(ct);
    }
}
