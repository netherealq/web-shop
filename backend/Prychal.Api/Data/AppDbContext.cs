using Microsoft.EntityFrameworkCore;
using Prychal.Api.Domain;

namespace Prychal.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<AuthSession> AuthSessions => Set<AuthSession>();
    public DbSet<Ad> Ads => Set<Ad>();
    public DbSet<Deal> Deals => Set<Deal>();
    public DbSet<Dispute> Disputes => Set<Dispute>();
    public DbSet<Message> Messages => Set<Message>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) => Schema.Configure(modelBuilder);

    private void AdvanceRevisions()
    {
        foreach (var e in ChangeTracker.Entries<Ad>().Where(e => e.State == EntityState.Modified))
            e.Entity.Revision = Guid.NewGuid();
        foreach (var e in ChangeTracker.Entries<Deal>().Where(e => e.State == EntityState.Modified))
            e.Entity.Revision = Guid.NewGuid();
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        AdvanceRevisions();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        AdvanceRevisions();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }
}
