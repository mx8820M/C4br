-- ╔══════════════════════════════════════════════════════════════════════════════════╗
-- ║ 002_ext_channels.sql — outbound channels, curated destinations, proposals,       ║
-- ║ saved sites (R1 step 8b, mx8820M/C4br#5)                                          ║
-- ║                                                                                  ║
-- ║ Same rules as 001: applied BY HAND in CompeteR-2's Supabase project, idempotent, ║
-- ║ every object ext_-prefixed, nothing of CompeteR-2's touched, no storage.*.       ║
-- ║ Hosted Supabase grants every new table to anon/authenticated; each table below  ║
-- ║ revokes everything first and grants back only what its RLS is written for.      ║
-- ║                                                                                  ║
-- ║   ext_destinations  curated places to post (admin-edited, service role writes); ║
-- ║                     signed-in users read the active ones                         ║
-- ║   ext_channels      a user's own outbound channels (own rows only)               ║
-- ║   ext_proposals     users suggest a site or report a removed post (insert own,   ║
-- ║                     pending only, read own); admins decide with the service role ║
-- ║   ext_user_sites    the hostnames a user chose to save, to restore them after a  ║
-- ║                     reinstall (own rows only). Saving is an explicit action.     ║
-- ╚══════════════════════════════════════════════════════════════════════════════════╝

-- Kinds: 'social_media' and 'startup_program' were added for C4ext's Channels page. Re-running
-- this file widens the CHECKs in place (DROP + ADD). The extension parses only the first four
-- and the last; /api/public/site-policy publishes the other two as 'other'.

-- The extension's host-pattern rule (extension/core/policy/hostname.ts), as in 001.
CREATE OR REPLACE FUNCTION public.ext_is_host_pattern(p TEXT) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE AS $$
  SELECT p IS NOT NULL AND length(p) <= 253
     AND p ~ '^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'
$$;
-- Used inside CHECK constraints, which run with the inserting user's rights, so signed-in users
-- need EXECUTE. It is pure (reads nothing). Everyone else loses it (CompeteR-2 gotcha 15).
REVOKE ALL ON FUNCTION public.ext_is_host_pattern(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ext_is_host_pattern(TEXT) TO authenticated;

-- ── Curated destinations ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ext_destinations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL DEFAULT 'community',
  host           TEXT NOT NULL,
  url            TEXT,
  notes          TEXT,
  rules_summary  TEXT,
  tested_by      TEXT,
  tested_at      DATE,
  active         BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ext_destinations DROP CONSTRAINT IF EXISTS ext_destinations_check;
ALTER TABLE public.ext_destinations ADD CONSTRAINT ext_destinations_check CHECK (
  length(name) BETWEEN 1 AND 200
  AND kind IN ('community', 'forum', 'directory', 'social_media', 'startup_program', 'other')
  AND public.ext_is_host_pattern(host)
  AND (url IS NULL OR (length(url) <= 2048 AND url ~ '^https://'))
  AND (notes IS NULL OR length(notes) <= 2000)
  AND (rules_summary IS NULL OR length(rules_summary) <= 2000)
  AND (tested_by IS NULL OR length(tested_by) <= 200)
);
ALTER TABLE public.ext_destinations DROP CONSTRAINT IF EXISTS ext_destinations_host_name_key;
ALTER TABLE public.ext_destinations ADD CONSTRAINT ext_destinations_host_name_key UNIQUE (host, name);

ALTER TABLE public.ext_destinations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ext_destinations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ext_destinations TO authenticated;
DROP POLICY IF EXISTS "ext: signed-in users read active destinations" ON public.ext_destinations;
CREATE POLICY "ext: signed-in users read active destinations" ON public.ext_destinations
  FOR SELECT TO authenticated USING (active);

-- ── A user's own outbound channels ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ext_channels (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destination_id       UUID REFERENCES public.ext_destinations(id) ON DELETE SET NULL,
  name                 TEXT NOT NULL,
  kind                 TEXT NOT NULL DEFAULT 'community',
  host                 TEXT NOT NULL,
  url                  TEXT,
  language             TEXT,
  tone                 TEXT,
  notes                TEXT,
  -- Optional, and only ever stricter than the site policy: the extension merges them with
  -- the strictest-wins rule (extension/core/policy/site-policy.ts).
  daily_cap            INTEGER,
  min_spacing_seconds  INTEGER,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ext_channels DROP CONSTRAINT IF EXISTS ext_channels_check;
ALTER TABLE public.ext_channels ADD CONSTRAINT ext_channels_check CHECK (
  length(name) BETWEEN 1 AND 120
  AND kind IN ('community', 'forum', 'directory', 'social_media', 'startup_program', 'other')
  AND public.ext_is_host_pattern(host)
  AND (url IS NULL OR (length(url) <= 2048 AND url ~ '^https://'))
  AND (language IS NULL OR length(language) <= 50)
  AND (tone IS NULL OR length(tone) <= 500)
  AND (notes IS NULL OR length(notes) <= 1000)
  AND (daily_cap IS NULL OR daily_cap BETWEEN 0 AND 10000)
  AND (min_spacing_seconds IS NULL OR min_spacing_seconds BETWEEN 0 AND 86400)
);
CREATE INDEX IF NOT EXISTS ext_channels_user_idx ON public.ext_channels (user_id, created_at);

ALTER TABLE public.ext_channels ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ext_channels FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ext_channels TO authenticated;
DROP POLICY IF EXISTS "ext: users manage own channels" ON public.ext_channels;
CREATE POLICY "ext: users manage own channels" ON public.ext_channels
  FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- ── Proposals: "add this site", "my post was removed here" ──────────────────────────
CREATE TABLE IF NOT EXISTS public.ext_proposals (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  host        TEXT NOT NULL,
  url         TEXT,
  note        TEXT,
  status      TEXT NOT NULL DEFAULT 'pending',
  admin_note  TEXT,
  decided_by  TEXT,
  decided_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ext_proposals DROP CONSTRAINT IF EXISTS ext_proposals_check;
ALTER TABLE public.ext_proposals ADD CONSTRAINT ext_proposals_check CHECK (
  kind IN ('add_site', 'removed_post')
  AND public.ext_is_host_pattern(host)
  AND (url IS NULL OR (length(url) <= 2048 AND url ~ '^https://'))
  AND (note IS NULL OR length(note) <= 1000)
  AND status IN ('pending', 'approved', 'rejected')
  AND (admin_note IS NULL OR length(admin_note) <= 1000)
);
CREATE INDEX IF NOT EXISTS ext_proposals_pending_idx ON public.ext_proposals (created_at) WHERE status = 'pending';

ALTER TABLE public.ext_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ext_proposals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.ext_proposals TO authenticated;
DROP POLICY IF EXISTS "ext: users read own proposals" ON public.ext_proposals;
CREATE POLICY "ext: users read own proposals" ON public.ext_proposals
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
-- A user can only file a fresh, undecided proposal for themselves.
DROP POLICY IF EXISTS "ext: users file pending proposals" ON public.ext_proposals;
CREATE POLICY "ext: users file pending proposals" ON public.ext_proposals
  FOR INSERT TO authenticated WITH CHECK (
    user_id = (SELECT auth.uid()) AND status = 'pending'
    AND admin_note IS NULL AND decided_by IS NULL AND decided_at IS NULL
  );

-- ── Saved sites (to restore after a reinstall) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ext_user_sites (
  user_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  host      TEXT NOT NULL,
  saved_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, host)
);
ALTER TABLE public.ext_user_sites DROP CONSTRAINT IF EXISTS ext_user_sites_host_check;
ALTER TABLE public.ext_user_sites ADD CONSTRAINT ext_user_sites_host_check CHECK (public.ext_is_host_pattern(host));

ALTER TABLE public.ext_user_sites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ext_user_sites FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.ext_user_sites TO authenticated;
DROP POLICY IF EXISTS "ext: users manage own saved sites" ON public.ext_user_sites;
CREATE POLICY "ext: users manage own saved sites" ON public.ext_user_sites
  FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
