using Microsoft.EntityFrameworkCore;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;

namespace Prychal.Api.Auth;

public sealed class UserProfiles(AppDbContext db)
{
    public async Task<UserResponse> GetAsync(User u, CancellationToken ct)
    {
        var stats = await db.Deals
            .Where(d => d.BuyerId == u.Id || d.SellerId == u.Id)
            .GroupBy(d => d.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync(ct);
        var released = stats.FirstOrDefault(x => x.Status == DealStatuses.Released)?.Count ?? 0;
        var cancelled = stats.FirstOrDefault(x => x.Status == DealStatuses.Cancelled)?.Count ?? 0;
        return ToResponse(u, released, cancelled);
    }

    public static UserResponse ToResponse(User u, int released, int cancelled) => new(
        u.Id, u.Username, u.Role, u.CreatedAt, released,
        released + cancelled == 0 ? null : (int)Math.Round(100m * released / (released + cancelled)),
        !u.Blocked && u.LastSeenAt >= DateTimeOffset.UtcNow.AddMinutes(-5),
        u.Blocked, u.BlockReason);
}
