ALTER TABLE "campaign_exchange_rates"
  ADD COLUMN "source" VARCHAR(16) NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "source_date" DATE,
  ALTER COLUMN "created_by_id" DROP NOT NULL;
