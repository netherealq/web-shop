using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Prychal.Api.Auth;
using Prychal.Api.Domain;

namespace Prychal.Api.Data;

public static class DatabaseBootstrap
{
    public static async Task InitializeAsync(IServiceProvider services, IConfiguration config, CancellationToken ct = default)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (config.GetValue("Database:ApplyMigrations", false))
            await db.Database.MigrateAsync(ct);
        var adminName = config["Admin:Username"]?.Trim();
        var adminPassword = config["Admin:Password"];
        if (string.IsNullOrEmpty(adminName) && string.IsNullOrEmpty(adminPassword)) return;
        if (string.IsNullOrEmpty(adminName) || !AuthRules.ValidUsername(adminName) || AuthRules.PasswordError(adminPassword) is not null)
            throw new InvalidOperationException("Set both Admin__Username and a valid Admin__Password.");
        var normal = adminName.ToUpperInvariant();
        var existing = await db.Users.SingleOrDefaultAsync(u => u.NormalizedUsername == normal, ct);
        if (existing is not null)
        {
            if (existing.Role != Roles.Admin)
                throw new InvalidOperationException("Admin username is occupied. No existing user is promoted.");
            return;
        }
        var admin = new User { Username = adminName, NormalizedUsername = normal, Role = Roles.Admin };
        admin.PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>().HashPassword(admin, adminPassword!);
        db.Users.Add(admin);
        await db.SaveChangesAsync(ct);
    }
}
