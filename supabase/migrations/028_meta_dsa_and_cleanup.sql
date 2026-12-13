-- 028 · Per-ad-account Meta DSA defaults (beneficiary & payor) + dismiss stale kickoff banner

CREATE TABLE IF NOT EXISTS meta_dsa_settings (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id      TEXT        NOT NULL,
  dsa_beneficiary TEXT        NOT NULL,
  dsa_payor       TEXT        NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, account_id)
);

DROP TRIGGER IF EXISTS meta_dsa_settings_updated_at ON meta_dsa_settings;
CREATE TRIGGER meta_dsa_settings_updated_at
  BEFORE UPDATE ON meta_dsa_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS meta_dsa_settings_user_account_idx
  ON meta_dsa_settings(user_id, account_id);

ALTER TABLE meta_dsa_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meta_dsa_settings_select ON meta_dsa_settings;
CREATE POLICY meta_dsa_settings_select ON meta_dsa_settings
  FOR SELECT USING (user_id = current_business_id());

DROP POLICY IF EXISTS meta_dsa_settings_insert ON meta_dsa_settings;
CREATE POLICY meta_dsa_settings_insert ON meta_dsa_settings
  FOR INSERT WITH CHECK (user_id = current_business_id());

DROP POLICY IF EXISTS meta_dsa_settings_update ON meta_dsa_settings;
CREATE POLICY meta_dsa_settings_update ON meta_dsa_settings
  FOR UPDATE USING (user_id = current_business_id())
  WITH CHECK (user_id = current_business_id());

DROP POLICY IF EXISTS meta_dsa_settings_delete ON meta_dsa_settings;
CREATE POLICY meta_dsa_settings_delete ON meta_dsa_settings
  FOR DELETE USING (user_id = current_business_id());

-- Clear old "Connect your Meta or Google Ads account..." kickoff recommendations
UPDATE ai_recommendations
SET dismissed_at = NOW()
WHERE action_type = 'setup_tracking'
  AND dismissed_at IS NULL;
