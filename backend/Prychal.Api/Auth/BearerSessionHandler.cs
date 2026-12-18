using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Prychal.Api.Data;

namespace Prychal.Api.Auth;

public sealed class BearerSessionHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger,
    UrlEncoder encoder, AppDbContext db)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!AuthenticationHeaderValue.TryParse(Request.Headers.Authorization.ToString(), out var header) ||
            !string.Equals(header.Scheme, SessionService.Scheme, StringComparison.OrdinalIgnoreCase))
            return AuthenticateResult.NoResult();

        if (!SessionService.ValidToken(header.Parameter))
            return AuthenticateResult.Fail("Invalid session");

        var digest = SessionService.Digest(header.Parameter!);
        var now = DateTimeOffset.UtcNow;
        var ct = Context.RequestAborted;
        var user = await (from session in db.AuthSessions.AsNoTracking()
                          join account in db.Users.AsNoTracking() on session.UserId equals account.Id
                          where session.TokenHash == digest && session.ExpiresAt > now && !account.Blocked
                          select account).SingleOrDefaultAsync(ct);

        if (user is null) return AuthenticateResult.Fail("Expired or revoked session");
        if (user.LastSeenAt is null || user.LastSeenAt < now.AddMinutes(-1))
        {
            await db.Users.Where(u => u.Id == user.Id && !u.Blocked)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.LastSeenAt, (DateTimeOffset?)now), ct);
        }

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Username),
            new Claim(ClaimTypes.Role, user.Role),
            new Claim(SessionService.SessionClaim, digest)
        };
        return AuthenticateResult.Success(new AuthenticationTicket(
            new ClaimsPrincipal(new ClaimsIdentity(claims, SessionService.Scheme)), SessionService.Scheme));
    }

    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = 401;
        Response.Headers.WWWAuthenticate = "Bearer";
        return Response.WriteAsJsonAsync(new { message = "Потрібно увійти" }, Context.RequestAborted);
    }

    protected override Task HandleForbiddenAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = 403;
        return Response.WriteAsJsonAsync(new { message = "У вас немає прав на цю дію" }, Context.RequestAborted);
    }
}
