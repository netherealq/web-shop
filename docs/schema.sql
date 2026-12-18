-- Reference schema; use EF migrations for the application database.
CREATE TABLE users (
    "Id" uuid NOT NULL,
    "Username" character varying(20) NOT NULL,
    "NormalizedUsername" character varying(20) NOT NULL,
    "PasswordHash" character varying(256) NOT NULL,
    "Role" character varying(10) NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    "LastSeenAt" timestamp with time zone NULL,
    "Blocked" boolean NOT NULL,
    "BlockReason" character varying(200) NULL,
    CONSTRAINT "PK_users" PRIMARY KEY ("Id"),
    CONSTRAINT "CK_users_role" CHECK ("Role" IN ('user','admin')),
    CONSTRAINT "CK_users_block" CHECK (("Blocked" AND "BlockReason" IS NOT NULL) OR (NOT "Blocked" AND "BlockReason" IS NULL))
);
CREATE UNIQUE INDEX "IX_users_NormalizedUsername" ON users ("NormalizedUsername");

CREATE TABLE auth_sessions (
    "TokenHash" character varying(64) NOT NULL,
    "UserId" uuid NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    "ExpiresAt" timestamp with time zone NOT NULL,
    CONSTRAINT "PK_auth_sessions" PRIMARY KEY ("TokenHash"),
    CONSTRAINT "FK_auth_sessions_users_UserId" FOREIGN KEY ("UserId") REFERENCES users ("Id") ON DELETE CASCADE,
    CONSTRAINT "CK_auth_sessions_expiry" CHECK ("ExpiresAt" > "CreatedAt")
);
CREATE INDEX "IX_auth_sessions_UserId" ON auth_sessions ("UserId");
CREATE INDEX "IX_auth_sessions_ExpiresAt" ON auth_sessions ("ExpiresAt");

CREATE TABLE ads (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "Side" character varying(4) NOT NULL,
    "Asset" character varying(8) NOT NULL,
    "Fiat" character varying(3) NOT NULL,
    "Price" numeric(24,8) NOT NULL,
    "Amount" numeric(24,8) NOT NULL,
    "MinLimit" numeric(24,2) NOT NULL,
    "MaxLimit" numeric(24,2) NOT NULL,
    "PaymentMethods" text[] NOT NULL,
    "Terms" character varying(200) NOT NULL,
    "Status" character varying(10) NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    "DeletedAt" timestamp with time zone NULL,
    "Revision" uuid NOT NULL,
    CONSTRAINT "PK_ads" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_ads_users_UserId" FOREIGN KEY ("UserId") REFERENCES users ("Id") ON DELETE RESTRICT,
    CONSTRAINT "CK_ads_side" CHECK ("Side" IN ('buy','sell')),
    CONSTRAINT "CK_ads_asset" CHECK ("Asset" IN ('USDT','BTC','ETH')),
    CONSTRAINT "CK_ads_fiat" CHECK ("Fiat" IN ('UAH','USD','EUR')),
    CONSTRAINT "CK_ads_values" CHECK ("Price" > 0 AND "Amount" >= 0 AND "MinLimit" > 0 AND "MaxLimit" >= "MinLimit"),
    CONSTRAINT "CK_ads_status" CHECK ("Status" IN ('active','closed')),
    CONSTRAINT "CK_ads_methods" CHECK (cardinality("PaymentMethods") > 0)
);
CREATE INDEX "IX_ads_UserId" ON ads ("UserId");
CREATE INDEX "IX_ads_Status_Side_Asset_Fiat" ON ads ("Status", "Side", "Asset", "Fiat");

CREATE TABLE deals (
    "Id" uuid NOT NULL,
    "AdId" uuid NOT NULL,
    "BuyerId" uuid NOT NULL,
    "SellerId" uuid NOT NULL,
    "Asset" character varying(8) NOT NULL,
    "Fiat" character varying(3) NOT NULL,
    "Price" numeric(24,8) NOT NULL,
    "AmountFiat" numeric(24,2) NOT NULL,
    "AmountCrypto" numeric(24,8) NOT NULL,
    "PaymentMethod" character varying(50) NOT NULL,
    "Status" character varying(10) NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    "ExpiresAt" timestamp with time zone NOT NULL,
    "Revision" uuid NOT NULL,
    CONSTRAINT "PK_deals" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_deals_ads_AdId" FOREIGN KEY ("AdId") REFERENCES ads ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_deals_users_BuyerId" FOREIGN KEY ("BuyerId") REFERENCES users ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_deals_users_SellerId" FOREIGN KEY ("SellerId") REFERENCES users ("Id") ON DELETE RESTRICT,
    CONSTRAINT "CK_deals_parties" CHECK ("BuyerId" <> "SellerId"),
    CONSTRAINT "CK_deals_status" CHECK ("Status" IN ('created','paid','released','cancelled','disputed')),
    CONSTRAINT "CK_deals_positive" CHECK ("Price" > 0 AND "AmountFiat" > 0 AND "AmountCrypto" > 0),
    CONSTRAINT "CK_deals_expiry" CHECK ("ExpiresAt" > "CreatedAt"),
    CONSTRAINT "CK_deals_asset" CHECK ("Asset" IN ('USDT','BTC','ETH')),
    CONSTRAINT "CK_deals_fiat" CHECK ("Fiat" IN ('UAH','USD','EUR'))
);
CREATE INDEX "IX_deals_AdId" ON deals ("AdId");
CREATE INDEX "IX_deals_BuyerId_Status" ON deals ("BuyerId", "Status");
CREATE INDEX "IX_deals_SellerId_Status" ON deals ("SellerId", "Status");
CREATE INDEX "IX_deals_Status_ExpiresAt" ON deals ("Status", "ExpiresAt");

CREATE TABLE disputes (
    "DealId" uuid NOT NULL,
    "OpenedBy" uuid NOT NULL,
    "Reason" character varying(500) NOT NULL,
    "OpenedAt" timestamp with time zone NOT NULL,
    "Resolution" character varying(7) NULL,
    "Comment" character varying(500) NULL,
    "ResolvedAt" timestamp with time zone NULL,
    CONSTRAINT "PK_disputes" PRIMARY KEY ("DealId"),
    CONSTRAINT "FK_disputes_deals_DealId" FOREIGN KEY ("DealId") REFERENCES deals ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_disputes_users_OpenedBy" FOREIGN KEY ("OpenedBy") REFERENCES users ("Id") ON DELETE RESTRICT,
    CONSTRAINT "CK_disputes_resolution" CHECK (("Resolution" IS NULL AND "Comment" IS NULL AND "ResolvedAt" IS NULL) OR ("Resolution" IS NOT NULL AND "Resolution" IN ('release','cancel') AND "Comment" IS NOT NULL AND "ResolvedAt" IS NOT NULL))
);
CREATE INDEX "IX_disputes_OpenedBy" ON disputes ("OpenedBy");

CREATE TABLE messages (
    "Id" uuid NOT NULL,
    "DealId" uuid NOT NULL,
    "AuthorId" uuid NULL,
    "System" boolean NOT NULL,
    "Text" character varying(500) NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "PK_messages" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_messages_deals_DealId" FOREIGN KEY ("DealId") REFERENCES deals ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_messages_users_AuthorId" FOREIGN KEY ("AuthorId") REFERENCES users ("Id") ON DELETE RESTRICT,
    CONSTRAINT "CK_messages_author" CHECK (("System" AND "AuthorId" IS NULL) OR (NOT "System" AND "AuthorId" IS NOT NULL))
);
CREATE INDEX "IX_messages_DealId_CreatedAt" ON messages ("DealId", "CreatedAt");
CREATE INDEX "IX_messages_AuthorId" ON messages ("AuthorId");
