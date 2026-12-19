using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;
using Prychal.Api.Market;

namespace Prychal.Api.Controllers;

[ApiController, Authorize(Roles = Roles.Admin), Route("api/admin")]
public sealed class AdminMarketController(AppDbContext db, MarketState market) : MarketControllerBase(db, market)
{
    [HttpGet("ads")]
    [ProducesResponseType<AdResponse[]>(200)]
    public async Task<IActionResult> Ads([FromQuery] string? status, CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        var query = Market.VisibleAds;
        if (!string.IsNullOrEmpty(status)) query = query.Where(a => a.Status == status);
        return Ok(await Market.AdsAsync(query, ct));
    }

    [HttpPost("ads/{id:guid}/close")]
    [ProducesResponseType<AdResponse>(200)]
    public Task<IActionResult> CloseAd(Guid id, CancellationToken ct) => WriteAsync(async _ =>
    {
        var ad = await Market.VisibleAds.SingleOrDefaultAsync(a => a.Id == id, ct);
        if (ad is null) return MissingAd();
        if (ad.Status == AdStatuses.Closed) return Clash("Оголошення вже закрите");
        ad.Status = AdStatuses.Closed;
        await Db.SaveChangesAsync(ct);
        return Ok((await Market.AdsAsync(Market.VisibleAds.Where(a => a.Id == id), ct)).Single());
    }, ct);

    [HttpGet("deals")]
    [ProducesResponseType<DealResponse[]>(200)]
    public async Task<IActionResult> Deals([FromQuery] string? status, CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        IQueryable<Deal> query = Db.Deals;
        if (!string.IsNullOrEmpty(status)) query = query.Where(d => d.Status == status);
        return Ok(await Market.DealsAsync(query, ct));
    }

    [HttpGet("disputes")]
    [ProducesResponseType<DealResponse[]>(200)]
    public async Task<IActionResult> Disputes(CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        return Ok(await Market.DealsAsync(Db.Deals.Where(d => Db.Disputes.Any(p => p.DealId == d.Id)), ct));
    }

    [HttpPost("disputes/{id:guid}/resolve")]
    [ProducesResponseType<DealResponse>(200)]
    public Task<IActionResult> Resolve(Guid id, ResolveDisputeRequest body, CancellationToken ct) => WriteAsync(async now =>
    {
        var deal = await Db.Deals.FindAsync([id], ct);
        var dispute = await Db.Disputes.FindAsync([id], ct);
        if (deal is null || dispute is null || deal.Status != DealStatuses.Disputed || dispute.ResolvedAt.HasValue)
            return Clash("Спір уже закрито або не знайдено");
        if (body.Resolution is not ("release" or "cancel")) return Bad("Оберіть рішення");
        var comment = (body.Comment ?? "").Trim();
        if (comment.Length is < 5 or > 500) return Bad("Коментар арбітра: від 5 до 500 символів");

        var release = body.Resolution == "release";
        deal.Status = release ? DealStatuses.Released : DealStatuses.Cancelled;
        dispute.Resolution = body.Resolution;
        dispute.Comment = comment;
        dispute.ResolvedAt = now;
        if (!release) await Market.ReturnStockAsync(deal, ct);
        Market.AddSystem(id, release ? "Арбітр завершив навчальну угоду." : "Арбітр скасував угоду. Умовний залишок повернуто.", now);
        await Db.SaveChangesAsync(ct);
        return Ok((await Market.DealsAsync(Db.Deals.Where(d => d.Id == id), ct)).Single());
    }, ct);

    [HttpGet("stats")]
    [ProducesResponseType<AdminStatsResponse>(200)]
    public async Task<IActionResult> Stats(CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        await using var tx = await Db.Database.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var users = await Db.Users.CountAsync(u => u.Role != Roles.Admin, ct);
        var blocked = await Db.Users.CountAsync(u => u.Blocked, ct);
        var ads = await Market.VisibleAds.CountAsync(a => a.Status == AdStatuses.Active, ct);
        var active = await Db.Deals.CountAsync(d => DealStatuses.Active.Contains(d.Status), ct);
        var disputes = await Db.Disputes.CountAsync(d => !d.ResolvedAt.HasValue, ct);
        var released = Db.Deals.Where(d => d.Status == DealStatuses.Released);
        var completed = await released.CountAsync(ct);
        var volume = await released.GroupBy(d => d.Fiat).OrderBy(g => g.Key)
            .Select(g => new VolumeResponse(g.Key, g.Sum(d => d.AmountFiat), g.Count())).ToArrayAsync(ct);
        var start = new DateTimeOffset(DateTime.UtcNow.Date.AddDays(-6), TimeSpan.Zero);
        var daily = new DailyResponse[7];
        for (var i = 0; i < daily.Length; i++)
        {
            var day = start.AddDays(i);
            var end = day.AddDays(1);
            daily[i] = new DailyResponse(day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                await Db.Deals.CountAsync(d => d.CreatedAt >= day && d.CreatedAt < end, ct));
        }
        await tx.CommitAsync(ct);
        return Ok(new AdminStatsResponse(users, blocked, ads, active, disputes, completed, volume, daily));
    }
}
