-- Add Meta effective status tracking on campaigns and restore 7 Dec Meta link
ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS meta_effective_status TEXT;

-- Relink Nizar's 7 Dec "Glyco IT UG Berlin Growth Campaign" (cleared during earlier
-- Disconnect Facebook testing) to the active-account Meta campaign 120252088661450282.
UPDATE campaigns
SET
  meta_campaign_id      = '120252088661450282',
  meta_adset_id         = '120252088662150282',
  meta_ad_id            = '120252088663000282',
  status                = 'paused',
  meta_effective_status = 'PAUSED',
  meta_error            = NULL,
  channels              = CASE
                            WHEN NOT ('meta' = ANY(COALESCE(channels, ARRAY[]::text[])))
                            THEN array_append(COALESCE(channels, ARRAY[]::text[]), 'meta')
                            ELSE channels
                          END,
  updated_at            = NOW()
WHERE id = '62a42096-fef7-4215-85a1-8272114c76d8'
  AND meta_campaign_id IS NULL;
