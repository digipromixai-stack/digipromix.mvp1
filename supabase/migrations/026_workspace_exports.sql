-- 026 · Workspace Data Export audit log, private exports storage bucket, and 7-day retention cleanup

CREATE TABLE IF NOT EXISTS workspace_exports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  requested_by    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path    text NOT NULL,
  file_size_bytes bigint,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workspace_exports_user_created
  ON workspace_exports (user_id, created_at DESC);

ALTER TABLE workspace_exports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workspace_exports_select_own" ON workspace_exports;
CREATE POLICY "workspace_exports_select_own" ON workspace_exports
  FOR SELECT USING (auth.uid() = user_id);

-- Private storage bucket for ZIP exports (never public; downloaded via 24h signed URLs)
INSERT INTO storage.buckets (id, name, public)
VALUES ('exports', 'exports', false)
ON CONFLICT (id) DO UPDATE SET public = false;
