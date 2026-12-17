CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'COLLECTOR');
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED');
CREATE TYPE "Currency" AS ENUM ('TRY', 'USD', 'EUR');
CREATE TYPE "DonationChannel" AS ENUM ('ONLINE', 'CASH', 'ASSOCIATION_BANK');
CREATE TYPE "DonationStatus" AS ENUM ('PLEDGED', 'PAYMENT_REPORTED', 'PAYMENT_VERIFIED', 'CANCELLED');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "full_name" VARCHAR(160) NOT NULL,
  "username" VARCHAR(64) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "phone" VARCHAR(32),
  "role" "UserRole" NOT NULL DEFAULT 'COLLECTOR',
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  "must_change_password" BOOLEAN NOT NULL DEFAULT TRUE,
  "totp_secret_encrypted" VARCHAR(512),
  "totp_enabled_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

CREATE TABLE "sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "token_hash" VARCHAR(128) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "revoked_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");
CREATE INDEX "sessions_user_id_expires_at_idx" ON "sessions"("user_id", "expires_at");

CREATE TABLE "login_attempts" (
  "key" VARCHAR(128) NOT NULL,
  "failures" INTEGER NOT NULL DEFAULT 0,
  "locked_until" TIMESTAMPTZ(6),
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("key"),
  CONSTRAINT "login_attempts_failures_check" CHECK ("failures" >= 0)
);

CREATE TABLE "campaigns" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "organization" VARCHAR(200) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
  "default_target_amount" DECIMAL(18,2) NOT NULL,
  "target_currency" "Currency" NOT NULL DEFAULT 'USD',
  "online_donation_url" VARCHAR(500),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "campaigns_default_target_amount_check" CHECK ("default_target_amount" >= 0),
  CONSTRAINT "campaigns_date_range_check" CHECK ("end_date" IS NULL OR "end_date" >= "start_date")
);

CREATE TABLE "campaign_participants" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "campaign_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "target_amount" DECIMAL(18,2) NOT NULL,
  "target_currency" "Currency" NOT NULL DEFAULT 'USD',
  "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "campaign_participants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "campaign_participants_target_amount_check" CHECK ("target_amount" >= 0)
);
CREATE UNIQUE INDEX "campaign_participants_campaign_id_user_id_key" ON "campaign_participants"("campaign_id", "user_id");
CREATE INDEX "campaign_participants_user_id_idx" ON "campaign_participants"("user_id");

CREATE TABLE "assistance_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(160) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "assistance_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "assistance_items_name_key" ON "assistance_items"("name");

CREATE TABLE "campaign_assistance_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "campaign_id" UUID NOT NULL,
  "item_id" UUID NOT NULL,
  "unit_price_try" DECIMAL(18,2),
  "valid_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "valid_to" TIMESTAMPTZ(6),
  CONSTRAINT "campaign_assistance_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "campaign_assistance_items_price_check" CHECK ("unit_price_try" IS NULL OR "unit_price_try" >= 0),
  CONSTRAINT "campaign_assistance_items_dates_check" CHECK ("valid_to" IS NULL OR "valid_to" > "valid_from")
);
CREATE INDEX "campaign_assistance_items_campaign_id_item_id_valid_from_idx" ON "campaign_assistance_items"("campaign_id", "item_id", "valid_from");

CREATE TABLE "campaign_exchange_rates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "campaign_id" UUID NOT NULL,
  "currency" "Currency" NOT NULL,
  "usd_per_unit" DECIMAL(18,8) NOT NULL,
  "valid_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "valid_to" TIMESTAMPTZ(6),
  "created_by_id" UUID NOT NULL,
  CONSTRAINT "campaign_exchange_rates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "campaign_exchange_rates_rate_check" CHECK ("usd_per_unit" > 0),
  CONSTRAINT "campaign_exchange_rates_dates_check" CHECK ("valid_to" IS NULL OR "valid_to" > "valid_from")
);
CREATE INDEX "campaign_exchange_rates_campaign_id_currency_valid_from_idx" ON "campaign_exchange_rates"("campaign_id", "currency", "valid_from");

CREATE TABLE "donations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "campaign_id" UUID NOT NULL,
  "recorded_by_id" UUID NOT NULL,
  "donor_name" VARCHAR(160) NOT NULL,
  "donation_date" DATE NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "currency" "Currency" NOT NULL,
  "exchange_rate_snapshot" DECIMAL(18,8) NOT NULL,
  "amount_usd" DECIMAL(18,2) NOT NULL,
  "channel" "DonationChannel" NOT NULL,
  "status" "DonationStatus" NOT NULL DEFAULT 'PLEDGED',
  "reference" VARCHAR(160),
  "description" TEXT,
  "receipt_object_key" VARCHAR(512),
  "receipt_file_name" VARCHAR(255),
  "receipt_mime_type" VARCHAR(120),
  "receipt_size_bytes" BIGINT,
  "verified_by_id" UUID,
  "verified_at" TIMESTAMPTZ(6),
  "cancelled_by_id" UUID,
  "cancelled_at" TIMESTAMPTZ(6),
  "cancellation_reason" VARCHAR(500),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "donations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "donations_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "donations_rate_check" CHECK ("exchange_rate_snapshot" > 0),
  CONSTRAINT "donations_amount_usd_check" CHECK ("amount_usd" > 0),
  CONSTRAINT "donations_receipt_size_check" CHECK ("receipt_size_bytes" IS NULL OR "receipt_size_bytes" >= 0),
  CONSTRAINT "donations_verified_fields_check" CHECK (("status" <> 'PAYMENT_VERIFIED') OR ("verified_by_id" IS NOT NULL AND "verified_at" IS NOT NULL)),
  CONSTRAINT "donations_cancelled_fields_check" CHECK (("status" <> 'CANCELLED') OR ("cancelled_by_id" IS NOT NULL AND "cancelled_at" IS NOT NULL AND "cancellation_reason" IS NOT NULL))
);
CREATE INDEX "donations_campaign_id_status_donation_date_idx" ON "donations"("campaign_id", "status", "donation_date");
CREATE INDEX "donations_recorded_by_id_campaign_id_created_at_idx" ON "donations"("recorded_by_id", "campaign_id", "created_at");
CREATE INDEX "donations_donor_name_idx" ON "donations"("donor_name");
CREATE INDEX "donations_reference_idx" ON "donations"("reference");

CREATE TABLE "donation_allocations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "donation_id" UUID NOT NULL,
  "item_id" UUID,
  "item_name_snapshot" VARCHAR(160) NOT NULL,
  "quantity" DECIMAL(18,3),
  "unit_price_snapshot_try" DECIMAL(18,2),
  "allocated_amount" DECIMAL(18,2) NOT NULL,
  CONSTRAINT "donation_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "donation_allocations_quantity_check" CHECK ("quantity" IS NULL OR "quantity" > 0),
  CONSTRAINT "donation_allocations_unit_price_check" CHECK ("unit_price_snapshot_try" IS NULL OR "unit_price_snapshot_try" >= 0),
  CONSTRAINT "donation_allocations_amount_check" CHECK ("allocated_amount" > 0)
);
CREATE INDEX "donation_allocations_donation_id_idx" ON "donation_allocations"("donation_id");
CREATE INDEX "donation_allocations_item_id_idx" ON "donation_allocations"("item_id");

CREATE TABLE "audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "actor_id" UUID,
  "action" VARCHAR(80) NOT NULL,
  "entity_type" VARCHAR(80) NOT NULL,
  "entity_id" UUID,
  "reason" VARCHAR(500),
  "changes" JSONB NOT NULL DEFAULT '{}',
  "ip_address" INET,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx" ON "audit_logs"("entity_type", "entity_id", "created_at");
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_participants" ADD CONSTRAINT "campaign_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_assistance_items" ADD CONSTRAINT "campaign_assistance_items_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_assistance_items" ADD CONSTRAINT "campaign_assistance_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "assistance_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_exchange_rates" ADD CONSTRAINT "campaign_exchange_rates_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_exchange_rates" ADD CONSTRAINT "campaign_exchange_rates_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donations" ADD CONSTRAINT "donations_cancelled_by_id_fkey" FOREIGN KEY ("cancelled_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donation_allocations" ADD CONSTRAINT "donation_allocations_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "donation_allocations" ADD CONSTRAINT "donation_allocations_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "assistance_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Cross-row safeguard: total allocations for one donation may never exceed its original amount.
CREATE FUNCTION check_donation_allocation_total() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  donation_amount NUMERIC(18,2);
  existing_total NUMERIC(18,2);
BEGIN
  SELECT "amount" INTO donation_amount FROM "donations" WHERE "id" = COALESCE(NEW."donation_id", OLD."donation_id") FOR UPDATE;
  IF donation_amount IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  SELECT COALESCE(SUM("allocated_amount"), 0) INTO existing_total
    FROM "donation_allocations"
    WHERE "donation_id" = COALESCE(NEW."donation_id", OLD."donation_id")
      AND (TG_OP <> 'UPDATE' OR "id" <> NEW."id");
  IF TG_OP <> 'DELETE' THEN
    existing_total := existing_total + NEW."allocated_amount";
  END IF;
  IF existing_total > donation_amount THEN
    RAISE EXCEPTION 'Donation allocations exceed donation amount' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
CREATE TRIGGER "donation_allocations_total_guard"
  BEFORE INSERT OR UPDATE OR DELETE ON "donation_allocations"
  FOR EACH ROW EXECUTE FUNCTION check_donation_allocation_total();

ALTER TABLE "campaign_exchange_rates" ADD CONSTRAINT "campaign_exchange_rates_usd_is_one_check"
  CHECK ("currency" <> 'USD' OR "usd_per_unit" = 1.00000000);
ALTER TABLE "donations" ADD CONSTRAINT "donations_usd_rate_is_one_check"
  CHECK ("currency" <> 'USD' OR "exchange_rate_snapshot" = 1.00000000);

-- Campaign and catalog configuration only; intentionally no user credentials or FX rates.
INSERT INTO "campaigns" ("id", "name", "description", "organization", "start_date", "status", "default_target_amount", "target_currency", "online_donation_url", "updated_at")
VALUES ('00000000-0000-4000-8000-000000000001', 'Lübnan Filistin Mülteci Kampları Yardım Programı', 'Sunrise Help ve Hicaz Derneği ortak yardım programı.', 'Sunrise Help ve Hicaz Derneği', '2026-12-26', 'DRAFT', 10000.00, 'USD', 'https://odeme.sunrisehelp.org/5006', CURRENT_TIMESTAMP);

INSERT INTO "assistance_items" ("id", "name") VALUES
('00000000-0000-4000-8000-000000000101', 'Yemek dağıtımı'),
('00000000-0000-4000-8000-000000000102', 'Gıda kolisi'),
('00000000-0000-4000-8000-000000000103', 'Battaniye'),
('00000000-0000-4000-8000-000000000104', 'Mazot'),
('00000000-0000-4000-8000-000000000105', 'Temiz su'),
('00000000-0000-4000-8000-000000000106', 'Elbise yardımı'),
('00000000-0000-4000-8000-000000000107', 'Ailelere çadır kurulumu ve yerleştirme'),
('00000000-0000-4000-8000-000000000108', 'Oyuncak'),
('00000000-0000-4000-8000-000000000109', 'Kurban'),
('00000000-0000-4000-8000-000000000110', 'Genel bağış');

INSERT INTO "campaign_assistance_items" ("campaign_id", "item_id", "unit_price_try") VALUES
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 8000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', 3000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', 1000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000104', 3000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000105', 3000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000106', 2000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000107', 25000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000108', 2000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000109', 15000),
('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000110', NULL);
