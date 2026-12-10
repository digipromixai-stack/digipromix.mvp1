-- 024 · Persist Meta targeting & objective choices on campaigns

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS target_city      TEXT,
  ADD COLUMN IF NOT EXISTS target_country   TEXT DEFAULT 'DE',
  ADD COLUMN IF NOT EXISTS target_radius_km INTEGER DEFAULT 25,
  ADD COLUMN IF NOT EXISTS target_age_min   INTEGER DEFAULT 18,
  ADD COLUMN IF NOT EXISTS target_age_max   INTEGER DEFAULT 65,
  ADD COLUMN IF NOT EXISTS meta_objective   TEXT DEFAULT 'OUTCOME_TRAFFIC';
