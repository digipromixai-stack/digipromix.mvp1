-- 022 · Meta Data Deletion callback support
-- Adds meta_user_id on ad_integrations so Meta's signed_request Data Deletion
-- callback can map an app-scoped Meta user_id to local DigiPromix records,
-- plus data_deletion_requests to serve confirmation-code status checks.

ALTER TABLE ad_integrations
  ADD COLUMN IF NOT EXISTS meta_user_id TEXT;

CREATE INDEX IF NOT EXISTS ad_integrations_meta_user_id_idx
  ON ad_integrations(meta_user_id)
  WHERE meta_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  confirmation_code  TEXT        NOT NULL UNIQUE,
  platform           TEXT        NOT NULL DEFAULT 'meta',
  meta_user_id       TEXT        NOT NULL,
  deleted_user_count INTEGER     NOT NULL DEFAULT 0,
  status             TEXT        NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed')),
  requested_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at       TIMESTAMPTZ
);

ALTER TABLE data_deletion_requests ENABLE ROW LEVEL SECURITY;
