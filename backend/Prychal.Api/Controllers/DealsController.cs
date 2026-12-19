using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;
using Prychal.Api.Market;

namespace Prychal.Api.Controllers;

[ApiController, Authorize, Route("api/deals")]
public sealed class DealsController(AppDbContext db, MarketState market) : MarketControllerBase(db, market)
{
    private IQueryable<Deal> Visible(Guid id)
    {
        var query = Db.Deals.Where(d => d.Id == id);
        return IsAdmin ? query : MarketState.Party(query, CurrentId);
    }

    [HttpGet]
    [ProducesResponseType<DealResponse[]>(200)]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        return Ok(await Market.DealsAsync(MarketState.Party(Db.Deals, CurrentId), ct));
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType<DealResponse>(200)]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        var deal = (await Market.DealsAsync(Visible(id), ct)).SingleOrDefault();
        return deal is null ? MissingDeal() : Ok(deal);
    }

    [HttpPost]
    [ProducesResponseType<DealResponse>(201)]
    public Task<IActionResult> Create(CreateDealRequest body, CancellationToken ct) => WriteAsync(async now =>
    {
        var ad = await Market.VisibleAds.SingleOrDefaultAsync(a => a.Id == body.AdId && a.Status == AdStatuses.Active, ct);
        if (ad is null) return MissingAd();
        var actor = CurrentId;
        if (ad.UserId == actor) return Bad("Не можна відкрити угоду за власним оголошенням");
        if (!MarketState.ValidNumber(body.AmountFiat, 2) ||
            body.AmountFiat < ad.MinLimit || body.AmountFiat > ad.MaxLimit)
            return Bad("Сума має бути в межах лімітів і мати не більше двох знаків після коми");
        var method = string.IsNullOrEmpty(body.PaymentMethod) ? ad.PaymentMethods[0] : body.PaymentMethod;
        if (!ad.PaymentMethods.Contains(method)) return Bad("Автор не приймає цей спосіб оплати");
        var active = Db.Deals.Where(d => DealStatuses.Active.Contains(d.Status));
        if (await MarketState.Party(active, actor).CountAsync(ct) >= MarketState.MaxDeals ||
            await MarketState.Party(active, ad.UserId).CountAsync(ct) >= MarketState.MaxDeals)
            return Clash("Один з учасників уже має 5 активних угод");
        var crypto = Math.Floor(body.AmountFiat / ad.Price * 1_000_000m) / 1_000_000m;
        if (crypto <= 0 || crypto > ad.Amount) return Bad("Сума занадто мала або недостатньо залишку");
        var sell = ad.Side == "sell";
        var deal = new Deal
        {
            AdId = ad.Id, BuyerId = sell ? actor : ad.UserId, SellerId = sell ? ad.UserId : actor,
            Asset = ad.Asset, Fiat = ad.Fiat, Price = ad.Price, AmountCrypto = crypto, AmountFiat = body.AmountFiat,
            PaymentMethod = method, CreatedAt = now, ExpiresAt = now.AddMinutes(15)
        };
        ad.Amount -= crypto;
        Db.Deals.Add(deal);
        Market.AddSystem(deal.Id, "Угоду створено. Позначте умовну оплату протягом 15 хвилин. Не надсилайте гроші чи платіжні реквізити.", now);
        if (ad.Terms.Length > 0) Market.AddSystem(deal.Id, $"Умови автора оголошення: {ad.Terms}", now.AddTicks(10));
        await Db.SaveChangesAsync(ct);
        return StatusCode(201, (await Market.DealsAsync(Db.Deals.Where(d => d.Id == deal.Id), ct)).Single());
    }, ct);

    [HttpPost("{id:guid}/pay")]
    [ProducesResponseType<DealResponse>(200)]
    public Task<IActionResult> Pay(Guid id, CancellationToken ct) =>
        Transition(id, "pay", null, ct);

    [HttpPost("{id:guid}/release")]
    [ProducesResponseType<DealResponse>(200)]
    public Task<IActionResult> Release(Guid id, CancellationToken ct) =>
        Transition(id, "release", null, ct);

    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType<DealResponse>(200)]
    public Task<IActionResult> Cancel(Guid id, CancellationToken ct) =>
        Transition(id, "cancel", null, ct);

    [HttpPost("{id:guid}/dispute")]
    [ProducesResponseType<DealResponse>(200)]
    public Task<IActionResult> Dispute(Guid id, DisputeRequest body, CancellationToken ct) =>
        Transition(id, "dispute", body.Reason, ct);

    private Task<IActionResult> Transition(Guid id, string action, string? reason, CancellationToken ct) =>
        WriteAsync(async now =>
        {
            var deal = await Visible(id).SingleOrDefaultAsync(ct);
            if (deal is null) return MissingDeal();
            var actor = CurrentId;
            var (expected, next, allowed, message) = action switch
            {
                "pay" => (DealStatuses.Created, DealStatuses.Paid, actor == deal.BuyerId, "Покупець позначив умовну оплату."),
                "release" => (DealStatuses.Paid, DealStatuses.Released, actor == deal.SellerId, "Продавець завершив навчальну угоду."),
                "cancel" => (DealStatuses.Created, DealStatuses.Cancelled, actor == deal.BuyerId, "Покупець скасував угоду."),
                "dispute" => (DealStatuses.Paid, DealStatuses.Disputed, actor == deal.BuyerId || actor == deal.SellerId,
                    "Відкрито спір. Підключиться арбітр."),
                _ => throw new InvalidOperationException("Unknown deal action.")
            };
            if (deal.Status != expected) return Clash("Ця дія зараз недоступна. Оновіть сторінку.");
            if (!allowed) return Denied();
            if (next == DealStatuses.Disputed)
            {
                var text = (reason ?? "").Trim();
                if (text.Length is < 10 or > 500) return Bad("Опис спору: від 10 до 500 символів");
                Db.Disputes.Add(new Dispute { DealId = id, OpenedBy = actor, Reason = text, OpenedAt = now });
            }
            if (next == DealStatuses.Cancelled) await Market.ReturnStockAsync(deal, ct);
            deal.Status = next;
            Market.AddSystem(id, message, now);
            await Db.SaveChangesAsync(ct);
            return Ok((await Market.DealsAsync(Db.Deals.Where(d => d.Id == id), ct)).Single());
        }, ct);

    [HttpGet("{id:guid}/messages")]
    [ProducesResponseType<MessageResponse[]>(200)]
    public async Task<IActionResult> Messages(Guid id, CancellationToken ct)
    {
        await Market.RefreshAsync(ct);
        if (!await Visible(id).AnyAsync(ct)) return MissingDeal();
        var list = await (from m in Db.Messages.AsNoTracking()
                          where m.DealId == id
                          join u in Db.Users on m.AuthorId equals (Guid?)u.Id into users
                          from u in users.DefaultIfEmpty()
                          orderby m.CreatedAt, m.Id
                          select new MessageResponse(m.Id, m.DealId, m.AuthorId, u == null ? null : u.Username,
                              m.System, m.Text, m.CreatedAt)).ToListAsync(ct);
        return Ok(list);
    }

    [HttpPost("{id:guid}/messages")]
    [ProducesResponseType<MessageResponse>(201)]
    public Task<IActionResult> Send(Guid id, SendMessageRequest body, CancellationToken ct) => WriteAsync(async now =>
    {
        var deal = await Visible(id).SingleOrDefaultAsync(ct);
        if (deal is null) return MissingDeal();
        if (!DealStatuses.Active.Contains(deal.Status)) return Bad("Чат закрито: угоду завершено");
        var text = (body.Text ?? "").Trim();
        if (text.Length is < 1 or > 500) return Bad("Повідомлення: від 1 до 500 символів");
        var actor = CurrentId;
        var name = await Db.Users.Where(u => u.Id == actor).Select(u => u.Username).SingleAsync(ct);
        var entry = new Message { DealId = id, AuthorId = actor, Text = text, CreatedAt = now };
        Db.Messages.Add(entry);
        await Db.SaveChangesAsync(ct);
        return StatusCode(201, new MessageResponse(entry.Id, id, actor, name, false, text, now));
    }, ct);
}
