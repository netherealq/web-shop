using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Prychal.Api.Auth;
using Prychal.Api.Contracts;
using Prychal.Api.Data;
using Prychal.Api.Domain;

namespace Prychal.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(AppDbContext db, IPasswordHasher<User> hasher,
    SessionService sessions, UserProfiles profiles) : ControllerBase
{
    private static readonly User DummyUser = new() { Username = "missing" };
    private static readonly string DummyHash = new PasswordHasher<User>(
        Microsoft.Extensions.Options.Options.Create(new PasswordHasherOptions { IterationCount = 210_000 }))
        .HashPassword(DummyUser, Guid.NewGuid().ToString());

    [HttpPost("register"), AllowAnonymous, EnableRateLimiting("auth")]
    [ProducesResponseType<AuthResponse>(201)]
    public async Task<IActionResult> Register(Credentials body, CancellationToken ct)
    {
        var name = (body.Username ?? "").Trim();
        if (!AuthRules.ValidUsername(name))
            return BadRequest(new ErrorResponse("Від 3 до 20 символів: латиниця, цифри та _"));
        if (AuthRules.PasswordError(body.Password) is { } error)
            return BadRequest(new ErrorResponse(error));
        var normalized = name.ToUpperInvariant();
        if (await db.Users.AnyAsync(u => u.NormalizedUsername == normalized, ct))
            return Conflict(new ErrorResponse("Це ім'я вже зайняте"));

        var user = new User { Username = name, NormalizedUsername = normalized };
        user.PasswordHash = hasher.HashPassword(user, body.Password!);
        db.Users.Add(user);
        try
        {
            var token = await sessions.IssueAsync(user, ct);
            return StatusCode(201, new AuthResponse(token, await profiles.GetAsync(user, ct)));
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "IX_users_NormalizedUsername" })
        {
            return Conflict(new ErrorResponse("Це ім'я вже зайняте"));
        }
    }

    [HttpPost("login"), AllowAnonymous, EnableRateLimiting("auth")]
    [ProducesResponseType<AuthResponse>(200)]
    public async Task<IActionResult> Login(Credentials body, CancellationToken ct)
    {
        var name = (body.Username ?? "").Trim();
        var password = body.Password ?? "";
        if (!AuthRules.ValidUsername(name) || password.Length is < 1 or > 64)
            return Unauthorized(new ErrorResponse("Невірне ім'я користувача або пароль"));

        var normalized = name.ToUpperInvariant();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var user = (await db.Users.FromSqlInterpolated(
            $"""SELECT * FROM users WHERE "NormalizedUsername" = {normalized} FOR UPDATE""")
            .ToListAsync(ct)).SingleOrDefault();
        var verified = hasher.VerifyHashedPassword(user ?? DummyUser, user?.PasswordHash ?? DummyHash, password);
        if (user is null || verified == PasswordVerificationResult.Failed)
            return Unauthorized(new ErrorResponse("Невірне ім'я користувача або пароль"));
        if (user.Blocked)
            return StatusCode(403, new ErrorResponse($"Акаунт заблоковано. Причина: {user.BlockReason}"));

        if (verified == PasswordVerificationResult.SuccessRehashNeeded)
            user.PasswordHash = hasher.HashPassword(user, password);
        var token = await sessions.IssueAsync(user, ct);
        await tx.CommitAsync(ct);
        return Ok(new AuthResponse(token, await profiles.GetAsync(user, ct)));
    }

    [HttpGet("me"), Authorize]
    [ProducesResponseType<UserResponse>(200)]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        var user = await CurrentUser(ct);
        return user is null || user.Blocked ? Unauthorized(new ErrorResponse("Потрібно увійти"))
            : Ok(await profiles.GetAsync(user, ct));
    }

    [HttpPost("change-password"), Authorize, EnableRateLimiting("auth")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest body, CancellationToken ct)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id))
            return Unauthorized(new ErrorResponse("Потрібно увійти"));
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var user = (await db.Users.FromSqlInterpolated(
            $"""SELECT * FROM users WHERE "Id" = {id} FOR UPDATE""")
            .ToListAsync(ct)).SingleOrDefault();
        if (user is null || user.Blocked) return Unauthorized(new ErrorResponse("Потрібно увійти"));
        var current = body.CurrentPassword ?? "";
        if (current.Length is < 1 or > 64 ||
            hasher.VerifyHashedPassword(user, user.PasswordHash, current) == PasswordVerificationResult.Failed)
            return BadRequest(new ErrorResponse("Невірний поточний пароль"));
        if (AuthRules.PasswordError(body.NewPassword) is { } error)
            return BadRequest(new ErrorResponse(error));
        if (current == body.NewPassword)
            return BadRequest(new ErrorResponse("Новий пароль має відрізнятися від поточного"));

        var digest = User.FindFirstValue(SessionService.SessionClaim);
        if (!await db.AuthSessions.AnyAsync(s => s.UserId == user.Id && s.TokenHash == digest &&
            s.ExpiresAt > DateTimeOffset.UtcNow, ct))
            return Unauthorized(new ErrorResponse("Потрібно увійти"));
        user.PasswordHash = hasher.HashPassword(user, body.NewPassword!);
        await db.SaveChangesAsync(ct);
        await db.AuthSessions.Where(s => s.UserId == user.Id && s.TokenHash != digest).ExecuteDeleteAsync(ct);
        await tx.CommitAsync(ct);
        return NoContent();
    }

    [HttpPost("logout"), Authorize]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        var digest = User.FindFirstValue(SessionService.SessionClaim);
        await db.AuthSessions.Where(s => s.TokenHash == digest).ExecuteDeleteAsync(ct);
        return NoContent();
    }

    private Task<User?> CurrentUser(CancellationToken ct) =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? db.Users.SingleOrDefaultAsync(u => u.Id == id, ct)
            : Task.FromResult<User?>(null);
}
