-- Restore the initial assistance catalog when a Preview database was created
-- before the catalog inserts were applied. Existing donation snapshots remain untouched.
INSERT INTO "assistance_items" ("id", "name", "is_active") VALUES
  ('00000000-0000-4000-8000-000000000101', 'Yemek dağıtımı', TRUE),
  ('00000000-0000-4000-8000-000000000102', 'Gıda kolisi', TRUE),
  ('00000000-0000-4000-8000-000000000103', 'Battaniye', TRUE),
  ('00000000-0000-4000-8000-000000000104', 'Mazot', TRUE),
  ('00000000-0000-4000-8000-000000000105', 'Temiz su', TRUE),
  ('00000000-0000-4000-8000-000000000106', 'Elbise yardımı', TRUE),
  ('00000000-0000-4000-8000-000000000107', 'Ailelere çadır kurulumu ve yerleştirme', TRUE),
  ('00000000-0000-4000-8000-000000000108', 'Oyuncak', TRUE),
  ('00000000-0000-4000-8000-000000000109', 'Kurban', TRUE),
  ('00000000-0000-4000-8000-000000000110', 'Genel bağış', TRUE)
ON CONFLICT ("name") DO UPDATE SET "is_active" = TRUE;

WITH defaults("name", "unit_price_try") AS (VALUES
  ('Yemek dağıtımı', 8000.00::NUMERIC(18,2)),
  ('Gıda kolisi', 3000.00::NUMERIC(18,2)),
  ('Battaniye', 1000.00::NUMERIC(18,2)),
  ('Mazot', 3000.00::NUMERIC(18,2)),
  ('Temiz su', 3000.00::NUMERIC(18,2)),
  ('Elbise yardımı', 2000.00::NUMERIC(18,2)),
  ('Ailelere çadır kurulumu ve yerleştirme', 25000.00::NUMERIC(18,2)),
  ('Oyuncak', 2000.00::NUMERIC(18,2)),
  ('Kurban', 15000.00::NUMERIC(18,2)),
  ('Genel bağış', NULL::NUMERIC(18,2))
)
INSERT INTO "campaign_assistance_items" ("campaign_id", "item_id", "unit_price_try")
SELECT c."id", i."id", d."unit_price_try"
FROM "campaigns" c
CROSS JOIN defaults d
JOIN "assistance_items" i ON i."name" = d."name"
WHERE i."is_active" = TRUE
  AND NOT EXISTS (
    SELECT 1 FROM "campaign_assistance_items" current_price
    WHERE current_price."campaign_id" = c."id"
      AND current_price."item_id" = i."id"
      AND current_price."valid_to" IS NULL
  );
