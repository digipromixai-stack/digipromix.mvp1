-- 025 · Advertiser-specific Impressum, Privacy Policy, and WhatsApp links for public landing pages

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS advertiser_impressum_url TEXT,
  ADD COLUMN IF NOT EXISTS advertiser_privacy_url   TEXT;

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS advertiser_impressum_url TEXT,
  ADD COLUMN IF NOT EXISTS advertiser_privacy_url   TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_number          TEXT;
