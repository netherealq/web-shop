using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;
using Prychal.Api.Market;

namespace Prychal.Api.Controllers;

[ApiController, Authorize, Route("api/ads")]
public sealed class AdsController(AppDbContext db, MarketState market) : MarketControllerBase(db, market)
{
    [HttpGet, AllowAnonymous]
    [ProducesResponseType<AdResponse[]>(200)]
    public async Task<IActionResult> List([FromQuery] string? side, [FromQuery] string? asset,
        [FromQuery] string? fiat, [FromQuery] string? payment, [FromQuery] decimal? amount, CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        if (amount.HasValue && amount.Value != 0 && !MarketState.ValidNumber(amount.Value, 2)) return Bad("Некоректна сума");
        var query = Market.VisibleAds.Where(a => a.Status == AdStatuses.Active && a.Amount > 0);
        if (!string.IsNullOrEmpty(side)) query = query.Where(a => a.Side == side);
        if (!string.IsNullOrEmpty(asset)) query = query.Where(a => a.Asset == asset);
        if (!string.IsNullOrEmpty(fiat)) query = query.Where(a => a.Fiat == fiat);
        if (!string.IsNullOrEmpty(payment)) query = query.Where(a => a.PaymentMethods.Contains(payment));
        if (amount is > 0)
        {
            var value = amount.Value;
            query = query.Where(a => value >= a.MinLimit && value <= a.MaxLimit &&
                Math.Floor(value / a.Price * 1_000_000m) / 1_000_000m <= a.Amount &&
                Math.Floor(value / a.Price * 1_000_000m) >= 1);
        }
        var rows = await Market.AdsAsync(query, ct);
        return Ok(rows.OrderBy(a => a.Side == "sell" ? 0 : 1)
            .ThenBy(a => a.Side == "sell" ? a.Price : -a.Price).ToArray());
    }

    [HttpGet("mine")]
    [ProducesResponseType<AdResponse[]>(200)]
    public async Task<IActionResult> Mine(CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        return Ok(await Market.AdsAsync(Market.VisibleAds.Where(a => a.UserId == CurrentId), ct));
    }

    [HttpPost]
    [ProducesResponseType<AdResponse>(201)]
    public Task<IActionResult> Create(CreateAdRequest body, CancellationToken ct) => WriteAsync(async now =>
    {
        var terms = (body.Terms ?? "").Trim();
        if (!MarketState.Sides.Contains(body.Side) || !MarketState.Assets.Contains(body.Asset) ||
            !MarketState.Fiats.Contains(body.Fiat)) return Bad("Некоректний тип або валюта оголошення");
        if (!MarketState.ValidNumber(body.Price, 8) || !MarketState.ValidNumber(body.Amount, 8) ||
            !MarketState.ValidNumber(body.MinLimit, 2) || !MarketState.ValidNumber(body.MaxLimit, 2) ||
            body.MinLimit > body.MaxLimit || body.MaxLimit > body.Amount * body.Price)
            return Bad("Некоректна ціна, кількість або ліміти");
        if (body.PaymentMethods is null || body.PaymentMethods.Length == 0 ||
            body.PaymentMethods.Any(p => !MarketState.Payments.Contains(p)))
            return Bad("Оберіть допустимі способи умовної оплати");
        if (terms.Length > 200) return Bad("Умови: максимум 200 символів");
        var owner = CurrentId;
        if (await ActiveCount(owner, ct) >= MarketState.MaxAds)
            return Clash("Можна мати не більше 10 активних оголошень");
        var ad = new Ad
        {
            UserId = owner, Side = body.Side, Asset = body.Asset, Fiat = body.Fiat, Price = body.Price,
            Amount = body.Amount, MinLimit = body.MinLimit, MaxLimit = body.MaxLimit,
            PaymentMethods = body.PaymentMethods.Distinct().ToArray(), Terms = terms, CreatedAt = now
        };
        Db.Ads.Add(ad);
        await Db.SaveChangesAsync(ct);
        return StatusCode(201, (await Market.AdsAsync(Market.VisibleAds.Where(a => a.Id == ad.Id), ct)).Single());
    }, ct);

    [HttpPatch("{id:guid}")]
    [ProducesResponseType<AdResponse>(200)]
    public Task<IActionResult> SetStatus(Guid id, SetAdStatusRequest body, CancellationToken ct) => WriteAsync(async _ =>
    {
        var ad = await Market.VisibleAds.SingleOrDefaultAsync(a => a.Id == id && a.UserId == CurrentId, ct);
        if (ad is null) return MissingAd();
        if (body.Status is not (AdStatuses.Active or AdStatuses.Closed)) return Bad("Некоректний статус");
        if (body.Status == AdStatuses.Active && ad.Status != AdStatuses.Active &&
            await ActiveCount(ad.UserId, ct) >= MarketState.MaxAds)
            return Clash("Можна мати не більше 10 активних оголошень");
        ad.Status = body.Status;
        await Db.SaveChangesAsync(ct);
        return Ok((await Market.AdsAsync(Market.VisibleAds.Where(a => a.Id == id), ct)).Single());
    }, ct);

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(204)]
    public Task<IActionResult> Remove(Guid id, CancellationToken ct) => WriteAsync(async now =>
    {
        var ad = await Market.VisibleAds.SingleOrDefaultAsync(a => a.Id == id && a.UserId == CurrentId, ct);
        if (ad is null) return MissingAd();
        if (await Db.Deals.AnyAsync(d => d.AdId == id && DealStatuses.Active.Contains(d.Status), ct))
            return Clash("За цим оголошенням є активні угоди");
        ad.Status = AdStatuses.Closed;
        ad.DeletedAt = now;
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }, ct);

    private Task<int> ActiveCount(Guid owner, CancellationToken ct) =>
        Market.VisibleAds.CountAsync(a => a.UserId == owner && a.Status == AdStatuses.Active, ct);
}
