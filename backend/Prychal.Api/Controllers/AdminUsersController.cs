using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Auth;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;
using Prychal.Api.Market;

namespace Prychal.Api.Controllers;

[ApiController, Authorize(Roles = Roles.Admin)]
[Route("api/admin/users")]
public sealed class AdminUsersController(AppDbContext db, UserProfiles profiles) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<AdminUserResponse[]>(200)]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] string? status, CancellationToken ct)
    {
        var query = db.Users.AsNoTracking();
        var term = search?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(term)) query = query.Where(u => u.NormalizedUsername.Contains(term));
        if (status == "blocked") query = query.Where(u => u.Blocked);
        if (status == "active") query = query.Where(u => !u.Blocked);
        var rows = await query.OrderByDescending(u => u.CreatedAt).Select(u => new
        {
            Account = u,
            Released = db.Deals.Count(d => d.Status == DealStatuses.Released && (d.BuyerId == u.Id || d.SellerId == u.Id)),
            Cancelled = db.Deals.Count(d => d.Status == DealStatuses.Cancelled && (d.BuyerId == u.Id || d.SellerId == u.Id)),
            Ads = db.Ads.Count(a => a.UserId == u.Id && a.Status == AdStatuses.Active && a.DeletedAt == null)
        }).ToListAsync(ct);
        return Ok(rows.Select(row =>
        {
            var u = UserProfiles.ToResponse(row.Account, row.Released, row.Cancelled);
            return new AdminUserResponse(u.Id, u.Username, u.Role, u.CreatedAt, u.Deals, u.Rate,
                u.Online, u.Blocked, u.BlockReason, row.Ads);
        }));
    }

    [HttpPost("{id}/block")]
    [ProducesResponseType<UserResponse>(200)]
    public async Task<IActionResult> Block(string id, BlockUserRequest body, CancellationToken ct)
    {
        if (!Guid.TryParse(id, out var userId)) return NotFound(new ErrorResponse("Користувача не знайдено"));
        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return NotFound(new ErrorResponse("Користувача не знайдено"));
        if (user.Role == Roles.Admin) return BadRequest(new ErrorResponse("Не можна заблокувати адміністратора"));
        if (user.Blocked) return Conflict(new ErrorResponse("Користувача вже заблоковано"));
        var reason = (body.Reason ?? "").Trim();
        if (reason.Length is < 5 or > 200)
            return BadRequest(new ErrorResponse("Причина блокування: від 5 до 200 символів"));

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await MarketState.LockAsync(db, ct);
        var updated = await db.Users.Where(u => u.Id == userId && !u.Blocked && u.Role != Roles.Admin)
            .ExecuteUpdateAsync(set => set.SetProperty(u => u.Blocked, true)
                .SetProperty(u => u.BlockReason, reason).SetProperty(u => u.LastSeenAt, (DateTimeOffset?)null), ct);
        if (updated == 0) return Conflict(new ErrorResponse("Стан користувача змінився"));
        await db.AuthSessions.Where(s => s.UserId == userId).ExecuteDeleteAsync(ct);
        var newRevision = Guid.NewGuid();
        await db.Ads.Where(a => a.UserId == userId && a.Status == AdStatuses.Active && a.DeletedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.Status, AdStatuses.Closed)
                .SetProperty(a => a.Revision, newRevision), ct);
        await tx.CommitAsync(ct);
        await db.Entry(user).ReloadAsync(ct);
        return Ok(await profiles.GetAsync(user, ct));
    }

    [HttpPost("{id}/unblock")]
    [ProducesResponseType<UserResponse>(200)]
    public async Task<IActionResult> Unblock(string id, CancellationToken ct)
    {
        if (!Guid.TryParse(id, out var userId)) return NotFound(new ErrorResponse("Користувача не знайдено"));
        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return NotFound(new ErrorResponse("Користувача не знайдено"));
        if (!user.Blocked) return Conflict(new ErrorResponse("Користувача не заблоковано"));
        var updated = await db.Users.Where(u => u.Id == userId && u.Blocked)
            .ExecuteUpdateAsync(set => set.SetProperty(u => u.Blocked, false)
                .SetProperty(u => u.BlockReason, (string?)null), ct);
        if (updated == 0) return Conflict(new ErrorResponse("Стан користувача змінився"));
        await db.Entry(user).ReloadAsync(ct);
        return Ok(await profiles.GetAsync(user, ct));
    }
}
