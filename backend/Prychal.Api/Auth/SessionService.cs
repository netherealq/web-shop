using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Data;
using Prychal.Api.Domain;

namespace Prychal.Api.Auth;

public sealed class SessionService(AppDbContext db)
{
    public const string Scheme = "Bearer";
    public const string SessionClaim = "session_digest";

    public static string Digest(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(token)));

    public static bool ValidToken(string? token) =>
        token is { Length: 64 } && token.All(c => char.IsAsciiHexDigit(c));

    public async Task<string> IssueAsync(User user, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        await db.AuthSessions.Where(s => s.UserId == user.Id && s.ExpiresAt <= now).ExecuteDeleteAsync(ct);
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        db.AuthSessions.Add(new AuthSession
        {
            TokenHash = Digest(token), UserId = user.Id, CreatedAt = now, ExpiresAt = now.AddHours(2)
        });
        user.LastSeenAt = now;
        await db.SaveChangesAsync(ct);
        return token;
    }
}
