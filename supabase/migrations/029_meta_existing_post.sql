-- 029 · Persist Meta ad account ID & selected Facebook Page post details on campaigns

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS meta_account_id        TEXT,
  ADD COLUMN IF NOT EXISTS meta_creative_source   TEXT,
  ADD COLUMN IF NOT EXISTS meta_post_id           TEXT,
  ADD COLUMN IF NOT EXISTS meta_post_message      TEXT,
  ADD COLUMN IF NOT EXISTS meta_post_image_url    TEXT,
  ADD COLUMN IF NOT EXISTS meta_post_permalink    TEXT,
  ADD COLUMN IF NOT EXISTS meta_post_created_time TEXT;
