ALTER TABLE "donations"
  ADD COLUMN "follow_up_at" DATE,
  ADD COLUMN "follow_up_note" VARCHAR(500);

CREATE INDEX "donations_campaign_id_status_follow_up_at_idx"
  ON "donations"("campaign_id", "status", "follow_up_at");
