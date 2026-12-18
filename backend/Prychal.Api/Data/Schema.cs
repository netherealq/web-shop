using Microsoft.EntityFrameworkCore;
using Prychal.Api.Domain;

namespace Prychal.Api.Data;

internal static class Schema
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        modelBuilder.HasAnnotation("Relational:MaxIdentifierLength", 63);
        modelBuilder.UseIdentityByDefaultColumns();
        modelBuilder.Entity<User>(e =>
        {
            e.ToTable("users", t =>
            {
                t.HasCheckConstraint("CK_users_role", "\"Role\" IN ('user','admin')");
                t.HasCheckConstraint("CK_users_block", "(\"Blocked\" AND \"BlockReason\" IS NOT NULL) OR (NOT \"Blocked\" AND \"BlockReason\" IS NULL)");
            });
            e.HasKey("Id").HasName("PK_users");
            e.Property<Guid>("Id").HasColumnType("uuid").IsRequired().ValueGeneratedNever();
            e.Property<string>("Username").HasColumnType("character varying(20)").IsRequired().HasMaxLength(20);
            e.Property<string>("NormalizedUsername").HasColumnType("character varying(20)").IsRequired().HasMaxLength(20);
            e.Property<string>("PasswordHash").HasColumnType("character varying(256)").IsRequired().HasMaxLength(256);
            e.Property<string>("Role").HasColumnType("character varying(10)").IsRequired().HasMaxLength(10);
            e.Property<DateTimeOffset>("CreatedAt").HasColumnType("timestamp with time zone").IsRequired();
            e.Property<DateTimeOffset?>("LastSeenAt").HasColumnType("timestamp with time zone");
            e.Property<bool>("Blocked").HasColumnType("boolean").IsRequired();
            e.Property<string>("BlockReason").HasColumnType("character varying(200)").HasMaxLength(200);
            e.HasIndex("NormalizedUsername").HasDatabaseName("IX_users_NormalizedUsername").IsUnique();
        });

        modelBuilder.Entity<AuthSession>(e =>
        {
            e.ToTable("auth_sessions", t =>
            {
                t.HasCheckConstraint("CK_auth_sessions_expiry", "\"ExpiresAt\" > \"CreatedAt\"");
            });
            e.HasKey("TokenHash").HasName("PK_auth_sessions");
            e.Property<string>("TokenHash").HasColumnType("character varying(64)").IsRequired().ValueGeneratedNever().HasMaxLength(64);
            e.Property<Guid>("UserId").HasColumnType("uuid").IsRequired();
            e.Property<DateTimeOffset>("CreatedAt").HasColumnType("timestamp with time zone").IsRequired();
            e.Property<DateTimeOffset>("ExpiresAt").HasColumnType("timestamp with time zone").IsRequired();
            e.HasIndex("UserId").HasDatabaseName("IX_auth_sessions_UserId");
            e.HasIndex("ExpiresAt").HasDatabaseName("IX_auth_sessions_ExpiresAt");
            e.HasOne<User>().WithMany().HasForeignKey("UserId").OnDelete(DeleteBehavior.Cascade).HasConstraintName("FK_auth_sessions_users_UserId");
        });

        modelBuilder.Entity<Ad>(e =>
        {
            e.ToTable("ads", t =>
            {
                t.HasCheckConstraint("CK_ads_side", "\"Side\" IN ('buy','sell')");
                t.HasCheckConstraint("CK_ads_asset", "\"Asset\" IN ('USDT','BTC','ETH')");
                t.HasCheckConstraint("CK_ads_fiat", "\"Fiat\" IN ('UAH','USD','EUR')");
                t.HasCheckConstraint("CK_ads_values", "\"Price\" > 0 AND \"Amount\" >= 0 AND \"MinLimit\" > 0 AND \"MaxLimit\" >= \"MinLimit\"");
                t.HasCheckConstraint("CK_ads_status", "\"Status\" IN ('active','closed')");
                t.HasCheckConstraint("CK_ads_methods", "cardinality(\"PaymentMethods\") > 0");
            });
            e.HasKey("Id").HasName("PK_ads");
            e.Property<Guid>("Id").HasColumnType("uuid").IsRequired().ValueGeneratedNever();
            e.Property<Guid>("UserId").HasColumnType("uuid").IsRequired();
            e.Property<string>("Side").HasColumnType("character varying(4)").IsRequired().HasMaxLength(4);
            e.Property<string>("Asset").HasColumnType("character varying(8)").IsRequired().HasMaxLength(8);
            e.Property<string>("Fiat").HasColumnType("character varying(3)").IsRequired().HasMaxLength(3);
            e.Property<decimal>("Price").HasColumnType("numeric(24,8)").IsRequired().HasPrecision(24, 8);
            e.Property<decimal>("Amount").HasColumnType("numeric(24,8)").IsRequired().HasPrecision(24, 8);
            e.Property<decimal>("MinLimit").HasColumnType("numeric(24,2)").IsRequired().HasPrecision(24, 2);
            e.Property<decimal>("MaxLimit").HasColumnType("numeric(24,2)").IsRequired().HasPrecision(24, 2);
            e.Property<string[]>("PaymentMethods").HasColumnType("text[]").IsRequired();
            e.Property<string>("Terms").HasColumnType("character varying(200)").IsRequired().HasMaxLength(200);
            e.Property<string>("Status").HasColumnType("character varying(10)").IsRequired().HasMaxLength(10);
            e.Property<DateTimeOffset>("CreatedAt").HasColumnType("timestamp with time zone").IsRequired();
            e.Property<DateTimeOffset?>("DeletedAt").HasColumnType("timestamp with time zone");
            e.Property<Guid>("Revision").HasColumnType("uuid").IsRequired().IsConcurrencyToken();
            e.HasIndex("UserId").HasDatabaseName("IX_ads_UserId");
            e.HasIndex("Status", "Side", "Asset", "Fiat").HasDatabaseName("IX_ads_Status_Side_Asset_Fiat");
            e.HasOne<User>().WithMany().HasForeignKey("UserId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_ads_users_UserId");
        });

        modelBuilder.Entity<Deal>(e =>
        {
            e.ToTable("deals", t =>
            {
                t.HasCheckConstraint("CK_deals_parties", "\"BuyerId\" <> \"SellerId\"");
                t.HasCheckConstraint("CK_deals_status", "\"Status\" IN ('created','paid','released','cancelled','disputed')");
                t.HasCheckConstraint("CK_deals_positive", "\"Price\" > 0 AND \"AmountFiat\" > 0 AND \"AmountCrypto\" > 0");
                t.HasCheckConstraint("CK_deals_expiry", "\"ExpiresAt\" > \"CreatedAt\"");
                t.HasCheckConstraint("CK_deals_asset", "\"Asset\" IN ('USDT','BTC','ETH')");
                t.HasCheckConstraint("CK_deals_fiat", "\"Fiat\" IN ('UAH','USD','EUR')");
            });
            e.HasKey("Id").HasName("PK_deals");
            e.Property<Guid>("Id").HasColumnType("uuid").IsRequired().ValueGeneratedNever();
            e.Property<Guid>("AdId").HasColumnType("uuid").IsRequired();
            e.Property<Guid>("BuyerId").HasColumnType("uuid").IsRequired();
            e.Property<Guid>("SellerId").HasColumnType("uuid").IsRequired();
            e.Property<string>("Asset").HasColumnType("character varying(8)").IsRequired().HasMaxLength(8);
            e.Property<string>("Fiat").HasColumnType("character varying(3)").IsRequired().HasMaxLength(3);
            e.Property<decimal>("Price").HasColumnType("numeric(24,8)").IsRequired().HasPrecision(24, 8);
            e.Property<decimal>("AmountFiat").HasColumnType("numeric(24,2)").IsRequired().HasPrecision(24, 2);
            e.Property<decimal>("AmountCrypto").HasColumnType("numeric(24,8)").IsRequired().HasPrecision(24, 8);
            e.Property<string>("PaymentMethod").HasColumnType("character varying(50)").IsRequired().HasMaxLength(50);
            e.Property<string>("Status").HasColumnType("character varying(10)").IsRequired().HasMaxLength(10);
            e.Property<DateTimeOffset>("CreatedAt").HasColumnType("timestamp with time zone").IsRequired();
            e.Property<DateTimeOffset>("ExpiresAt").HasColumnType("timestamp with time zone").IsRequired();
            e.Property<Guid>("Revision").HasColumnType("uuid").IsRequired().IsConcurrencyToken();
            e.HasIndex("AdId").HasDatabaseName("IX_deals_AdId");
            e.HasIndex("BuyerId", "Status").HasDatabaseName("IX_deals_BuyerId_Status");
            e.HasIndex("SellerId", "Status").HasDatabaseName("IX_deals_SellerId_Status");
            e.HasIndex("Status", "ExpiresAt").HasDatabaseName("IX_deals_Status_ExpiresAt");
            e.HasOne<Ad>().WithMany().HasForeignKey("AdId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_deals_ads_AdId");
            e.HasOne<User>().WithMany().HasForeignKey("BuyerId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_deals_users_BuyerId");
            e.HasOne<User>().WithMany().HasForeignKey("SellerId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_deals_users_SellerId");
        });

        modelBuilder.Entity<Dispute>(e =>
        {
            e.ToTable("disputes", t =>
            {
                t.HasCheckConstraint("CK_disputes_resolution", "(\"Resolution\" IS NULL AND \"Comment\" IS NULL AND \"ResolvedAt\" IS NULL) OR (\"Resolution\" IS NOT NULL AND \"Resolution\" IN ('release','cancel') AND \"Comment\" IS NOT NULL AND \"ResolvedAt\" IS NOT NULL)");
            });
            e.HasKey("DealId").HasName("PK_disputes");
            e.Property<Guid>("DealId").HasColumnType("uuid").IsRequired().ValueGeneratedNever();
            e.Property<Guid>("OpenedBy").HasColumnType("uuid").IsRequired();
            e.Property<string>("Reason").HasColumnType("character varying(500)").IsRequired().HasMaxLength(500);
            e.Property<DateTimeOffset>("OpenedAt").HasColumnType("timestamp with time zone").IsRequired();
            e.Property<string>("Resolution").HasColumnType("character varying(7)").HasMaxLength(7);
            e.Property<string>("Comment").HasColumnType("character varying(500)").HasMaxLength(500);
            e.Property<DateTimeOffset?>("ResolvedAt").HasColumnType("timestamp with time zone");
            e.HasIndex("OpenedBy").HasDatabaseName("IX_disputes_OpenedBy");
            e.HasOne<Deal>().WithOne().HasForeignKey<Dispute>("DealId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_disputes_deals_DealId");
            e.HasOne<User>().WithMany().HasForeignKey("OpenedBy").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_disputes_users_OpenedBy");
        });

        modelBuilder.Entity<Message>(e =>
        {
            e.ToTable("messages", t =>
            {
                t.HasCheckConstraint("CK_messages_author", "(\"System\" AND \"AuthorId\" IS NULL) OR (NOT \"System\" AND \"AuthorId\" IS NOT NULL)");
            });
            e.HasKey("Id").HasName("PK_messages");
            e.Property<Guid>("Id").HasColumnType("uuid").IsRequired().ValueGeneratedNever();
            e.Property<Guid>("DealId").HasColumnType("uuid").IsRequired();
            e.Property<Guid?>("AuthorId").HasColumnType("uuid");
            e.Property<bool>("System").HasColumnType("boolean").IsRequired();
            e.Property<string>("Text").HasColumnType("character varying(500)").IsRequired().HasMaxLength(500);
            e.Property<DateTimeOffset>("CreatedAt").HasColumnType("timestamp with time zone").IsRequired();
            e.HasIndex("DealId", "CreatedAt").HasDatabaseName("IX_messages_DealId_CreatedAt");
            e.HasIndex("AuthorId").HasDatabaseName("IX_messages_AuthorId");
            e.HasOne<Deal>().WithMany().HasForeignKey("DealId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_messages_deals_DealId");
            e.HasOne<User>().WithMany().HasForeignKey("AuthorId").OnDelete(DeleteBehavior.Restrict).HasConstraintName("FK_messages_users_AuthorId");
        });

    }
}
