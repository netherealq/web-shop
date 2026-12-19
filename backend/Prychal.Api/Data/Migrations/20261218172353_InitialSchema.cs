using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Prychal.Api.Data.Migrations
{
    public partial class InitialSchema : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Username = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    NormalizedUsername = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    PasswordHash = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Role = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    LastSeenAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Blocked = table.Column<bool>(type: "boolean", nullable: false),
                    BlockReason = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_users", x => x.Id);
                    table.CheckConstraint("CK_users_block", "(\"Blocked\" AND \"BlockReason\" IS NOT NULL) OR (NOT \"Blocked\" AND \"BlockReason\" IS NULL)");
                    table.CheckConstraint("CK_users_role", "\"Role\" IN ('user','admin')");
                });

            migrationBuilder.CreateTable(
                name: "ads",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Side = table.Column<string>(type: "character varying(4)", maxLength: 4, nullable: false),
                    Asset = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    Fiat = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    Price = table.Column<decimal>(type: "numeric(24,8)", precision: 24, scale: 8, nullable: false),
                    Amount = table.Column<decimal>(type: "numeric(24,8)", precision: 24, scale: 8, nullable: false),
                    MinLimit = table.Column<decimal>(type: "numeric(24,2)", precision: 24, scale: 2, nullable: false),
                    MaxLimit = table.Column<decimal>(type: "numeric(24,2)", precision: 24, scale: 2, nullable: false),
                    PaymentMethods = table.Column<string[]>(type: "text[]", nullable: false),
                    Terms = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Status = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    DeletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Revision = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ads", x => x.Id);
                    table.CheckConstraint("CK_ads_asset", "\"Asset\" IN ('USDT','BTC','ETH')");
                    table.CheckConstraint("CK_ads_fiat", "\"Fiat\" IN ('UAH','USD','EUR')");
                    table.CheckConstraint("CK_ads_methods", "cardinality(\"PaymentMethods\") > 0");
                    table.CheckConstraint("CK_ads_side", "\"Side\" IN ('buy','sell')");
                    table.CheckConstraint("CK_ads_status", "\"Status\" IN ('active','closed')");
                    table.CheckConstraint("CK_ads_values", "\"Price\" > 0 AND \"Amount\" >= 0 AND \"MinLimit\" > 0 AND \"MaxLimit\" >= \"MinLimit\"");
                    table.ForeignKey(
                        name: "FK_ads_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "auth_sessions",
                columns: table => new
                {
                    TokenHash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ExpiresAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_auth_sessions", x => x.TokenHash);
                    table.CheckConstraint("CK_auth_sessions_expiry", "\"ExpiresAt\" > \"CreatedAt\"");
                    table.ForeignKey(
                        name: "FK_auth_sessions_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "deals",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdId = table.Column<Guid>(type: "uuid", nullable: false),
                    BuyerId = table.Column<Guid>(type: "uuid", nullable: false),
                    SellerId = table.Column<Guid>(type: "uuid", nullable: false),
                    Asset = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    Fiat = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    Price = table.Column<decimal>(type: "numeric(24,8)", precision: 24, scale: 8, nullable: false),
                    AmountFiat = table.Column<decimal>(type: "numeric(24,2)", precision: 24, scale: 2, nullable: false),
                    AmountCrypto = table.Column<decimal>(type: "numeric(24,8)", precision: 24, scale: 8, nullable: false),
                    PaymentMethod = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    Status = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ExpiresAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Revision = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_deals", x => x.Id);
                    table.CheckConstraint("CK_deals_asset", "\"Asset\" IN ('USDT','BTC','ETH')");
                    table.CheckConstraint("CK_deals_expiry", "\"ExpiresAt\" > \"CreatedAt\"");
                    table.CheckConstraint("CK_deals_fiat", "\"Fiat\" IN ('UAH','USD','EUR')");
                    table.CheckConstraint("CK_deals_parties", "\"BuyerId\" <> \"SellerId\"");
                    table.CheckConstraint("CK_deals_positive", "\"Price\" > 0 AND \"AmountFiat\" > 0 AND \"AmountCrypto\" > 0");
                    table.CheckConstraint("CK_deals_status", "\"Status\" IN ('created','paid','released','cancelled','disputed')");
                    table.ForeignKey(
                        name: "FK_deals_ads_AdId",
                        column: x => x.AdId,
                        principalTable: "ads",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_deals_users_BuyerId",
                        column: x => x.BuyerId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_deals_users_SellerId",
                        column: x => x.SellerId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "disputes",
                columns: table => new
                {
                    DealId = table.Column<Guid>(type: "uuid", nullable: false),
                    OpenedBy = table.Column<Guid>(type: "uuid", nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    OpenedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Resolution = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: true),
                    Comment = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ResolvedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_disputes", x => x.DealId);
                    table.CheckConstraint("CK_disputes_resolution", "(\"Resolution\" IS NULL AND \"Comment\" IS NULL AND \"ResolvedAt\" IS NULL) OR (\"Resolution\" IS NOT NULL AND \"Resolution\" IN ('release','cancel') AND \"Comment\" IS NOT NULL AND \"ResolvedAt\" IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_disputes_deals_DealId",
                        column: x => x.DealId,
                        principalTable: "deals",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_disputes_users_OpenedBy",
                        column: x => x.OpenedBy,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "messages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DealId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorId = table.Column<Guid>(type: "uuid", nullable: true),
                    System = table.Column<bool>(type: "boolean", nullable: false),
                    Text = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_messages", x => x.Id);
                    table.CheckConstraint("CK_messages_author", "(\"System\" AND \"AuthorId\" IS NULL) OR (NOT \"System\" AND \"AuthorId\" IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_messages_deals_DealId",
                        column: x => x.DealId,
                        principalTable: "deals",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_messages_users_AuthorId",
                        column: x => x.AuthorId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ads_Status_Side_Asset_Fiat",
                table: "ads",
                columns: new[] { "Status", "Side", "Asset", "Fiat" });

            migrationBuilder.CreateIndex(
                name: "IX_ads_UserId",
                table: "ads",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_auth_sessions_ExpiresAt",
                table: "auth_sessions",
                column: "ExpiresAt");

            migrationBuilder.CreateIndex(
                name: "IX_auth_sessions_UserId",
                table: "auth_sessions",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_deals_AdId",
                table: "deals",
                column: "AdId");

            migrationBuilder.CreateIndex(
                name: "IX_deals_BuyerId_Status",
                table: "deals",
                columns: new[] { "BuyerId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_deals_SellerId_Status",
                table: "deals",
                columns: new[] { "SellerId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_deals_Status_ExpiresAt",
                table: "deals",
                columns: new[] { "Status", "ExpiresAt" });

            migrationBuilder.CreateIndex(
                name: "IX_disputes_OpenedBy",
                table: "disputes",
                column: "OpenedBy");

            migrationBuilder.CreateIndex(
                name: "IX_messages_AuthorId",
                table: "messages",
                column: "AuthorId");

            migrationBuilder.CreateIndex(
                name: "IX_messages_DealId_CreatedAt",
                table: "messages",
                columns: new[] { "DealId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_users_NormalizedUsername",
                table: "users",
                column: "NormalizedUsername",
                unique: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "auth_sessions");

            migrationBuilder.DropTable(
                name: "disputes");

            migrationBuilder.DropTable(
                name: "messages");

            migrationBuilder.DropTable(
                name: "deals");

            migrationBuilder.DropTable(
                name: "ads");

            migrationBuilder.DropTable(
                name: "users");
        }
    }
}
