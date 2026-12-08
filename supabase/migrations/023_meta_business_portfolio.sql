-- 023 · Store selected Meta Business Portfolio on ad_integrations and reach on campaign_performance

ALTER TABLE ad_integrations
  ADD COLUMN IF NOT EXISTS business_id   TEXT,
  ADD COLUMN IF NOT EXISTS business_name TEXT;

ALTER TABLE campaign_performance
  ADD COLUMN IF NOT EXISTS reach         INTEGER DEFAULT 0;
