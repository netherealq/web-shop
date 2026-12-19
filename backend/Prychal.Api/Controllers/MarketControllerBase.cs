using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;
using Prychal.Api.Market;

namespace Prychal.Api.Controllers;

public abstract class MarketControllerBase(AppDbContext db, MarketState market) : ControllerBase
{
    protected AppDbContext Db { get; } = db;
    protected MarketState Market { get; } = market;
    protected Guid CurrentId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    protected bool IsAdmin => User.IsInRole(Roles.Admin);
    protected ObjectResult MissingAd() => NotFound(new ErrorResponse("Оголошення не знайдено"));
    protected ObjectResult MissingDeal() => NotFound(new ErrorResponse("Угоду не знайдено"));
    protected ObjectResult Bad(string text) => BadRequest(new ErrorResponse(text));
    protected ObjectResult Clash(string text) => Conflict(new ErrorResponse(text));
    protected ObjectResult Denied() => StatusCode(403, new ErrorResponse("У вас немає прав на цю дію"));

    protected async Task<IActionResult> WriteAsync(Func<DateTimeOffset, Task<IActionResult>> action, CancellationToken ct)
    {
        try
        {
            await using var tx = await Db.Database.BeginTransactionAsync(ct);
            await MarketState.LockAsync(Db, ct);
            if (!await Db.Users.AnyAsync(u => u.Id == CurrentId && !u.Blocked, ct))
                return Unauthorized(new ErrorResponse("Потрібно увійти"));
            var now = DateTimeOffset.UtcNow;
            await Market.ExpireLockedAsync(now, ct);
            var result = await action(now);
            await tx.CommitAsync(ct);
            return result;
        }
        catch (Exception e) when (MarketState.IsConflict(e))
        {
            return Clash("Стан змінився. Оновіть сторінку та перевірте результат.");
        }
    }
}
