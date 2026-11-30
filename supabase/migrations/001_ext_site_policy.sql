-- ╔══════════════════════════════════════════════════════════════════════════════════╗
-- ║ 001_ext_site_policy.sql — the live site policy for the C4br extension (R1, #7)   ║
-- ║                                                                                  ║
-- ║ Runs in CompeteR-2's Supabase project (shared with CompeteR-TG), applied BY HAND ║
-- ║ in the SQL editor. Rules, as CompeteR-TG's migrations:                           ║
-- ║   * idempotent: safe to run twice (scripts/check-migrations.sh proves it)        ║
-- ║   * every object is ext_-prefixed; nothing of CompeteR-2's is touched            ║
-- ║   * no storage.* statements (CompeteR-2 gotcha 2)                                ║
-- ║   * written only with the service role, through the panel's admin routes:       ║
-- ║     RLS on, no policies, and table privileges revoked from anon/authenticated    ║
-- ║                                                                                  ║
-- ║ The extension can only be TIGHTENED by this list (block, lower grade/cap,        ║
-- ║ longer spacing); it ignores anything looser than its bundled limits. The CHECKs  ║
-- ║ below keep values in range; max_grade stops at 1 (R1 is G0/G1 only).             ║
-- ╚══════════════════════════════════════════════════════════════════════════════════╝

CREATE TABLE IF NOT EXISTS public.ext_policy_entries (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host                 TEXT NOT NULL,
  blocked              BOOLEAN NOT NULL DEFAULT false,
  max_grade            SMALLINT,
  daily_cap            INTEGER,
  min_spacing_seconds  INTEGER,
  note                 TEXT,
  created_by           TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ext_policy_entries DROP CONSTRAINT IF EXISTS ext_policy_entries_host_key;
ALTER TABLE public.ext_policy_entries ADD CONSTRAINT ext_policy_entries_host_key UNIQUE (host);
ALTER TABLE public.ext_policy_entries DROP CONSTRAINT IF EXISTS ext_policy_entries_host_check;
ALTER TABLE public.ext_policy_entries ADD CONSTRAINT ext_policy_entries_host_check CHECK (
  length(host) <= 253
  AND host ~ '^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'
);
ALTER TABLE public.ext_policy_entries DROP CONSTRAINT IF EXISTS ext_policy_entries_values_check;
ALTER TABLE public.ext_policy_entries ADD CONSTRAINT ext_policy_entries_values_check CHECK (
  (max_grade IS NULL OR max_grade BETWEEN 0 AND 1)
  AND (daily_cap IS NULL OR daily_cap BETWEEN 0 AND 10000)
  AND (min_spacing_seconds IS NULL OR min_spacing_seconds BETWEEN 0 AND 86400)
  AND (note IS NULL OR length(note) <= 1000)
);

-- Append-only history: who changed what, when and why. Its newest id is the list's version.
CREATE TABLE IF NOT EXISTS public.ext_policy_history (
  id          BIGSERIAL PRIMARY KEY,
  host        TEXT NOT NULL,
  action      TEXT NOT NULL,
  before      JSONB,
  after       JSONB,
  reason      TEXT NOT NULL,
  changed_by  TEXT NOT NULL,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ext_policy_history DROP CONSTRAINT IF EXISTS ext_policy_history_action_check;
ALTER TABLE public.ext_policy_history ADD CONSTRAINT ext_policy_history_action_check CHECK (action IN ('create', 'update', 'delete'));
CREATE INDEX IF NOT EXISTS ext_policy_history_changed_at_idx ON public.ext_policy_history (changed_at DESC);

-- Service role only. RLS with no policies blocks anon/authenticated; revoking the table
-- privileges hosted Supabase grants by default is the second wall (CompeteR-2 gotcha 15).
ALTER TABLE public.ext_policy_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ext_policy_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ext_policy_entries FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ext_policy_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.ext_policy_history_id_seq FROM PUBLIC, anon, authenticated;
