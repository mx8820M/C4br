-- ╔══════════════════════════════════════════════════════════════════════════════════╗
-- ║ 003_ext_actions.sql — outbound actions (R1 step 8c, mx8820M/C4br#6)               ║
-- ║                                                                                  ║
-- ║ Same rules as 001/002: applied BY HAND in CompeteR-2's Supabase project,         ║
-- ║ idempotent, ext_-prefixed, nothing of CompeteR-2's touched, no storage.*.        ║
-- ║                                                                                  ║
-- ║   ext_actions   one row per item to place: the draft, where it goes, where it    ║
-- ║                 came from, its status. Own rows only.                            ║
-- ║                                                                                  ║
-- ║ The approval is kept by the DATABASE, not trusted from the client: a trigger     ║
-- ║ copies the exact text, title and address into approved_* when the status turns   ║
-- ║ 'approved', forgets the approval as soon as any of them changes, and refuses     ║
-- ║ 'prefilled' without one. That is the record G2 (R2) will sign.                   ║
-- ╚══════════════════════════════════════════════════════════════════════════════════╝

CREATE TABLE IF NOT EXISTS public.ext_actions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Where the item came from.
  source          TEXT NOT NULL DEFAULT 'manual',
  source_id       UUID,
  source_text     TEXT,
  -- Where it goes.
  channel         TEXT NOT NULL,
  channel_id      UUID REFERENCES public.ext_channels(id) ON DELETE SET NULL,
  host            TEXT NOT NULL,
  target_url      TEXT NOT NULL,
  community       TEXT,
  -- What is placed there.
  title           TEXT,
  text            TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'draft',
  approved_title  TEXT,
  approved_text   TEXT,
  approved_url    TEXT,
  approved_at     TIMESTAMPTZ,
  prefilled_at    TIMESTAMPTZ,
  posted_at       TIMESTAMPTZ,
  posted_url      TEXT,
  removed_at      TIMESTAMPTZ,
  note            TEXT,
  -- The extension's audit id of the last fill, so both logs can be matched.
  audit_id        TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ext_actions DROP CONSTRAINT IF EXISTS ext_actions_check;
ALTER TABLE public.ext_actions ADD CONSTRAINT ext_actions_check CHECK (
  source IN ('competer2_priority', 'competer2_seed', 'thread', 'manual')
  AND (source_text IS NULL OR length(source_text) <= 40000)
  AND channel IN ('x', 'reddit', 'bluesky', 'own')
  -- An exact hostname: an action targets one place, never a wildcard.
  AND public.ext_is_host_pattern(host) AND host NOT LIKE '*.%'
  AND length(target_url) <= 2048 AND target_url ~ '^https://'
  AND (community IS NULL OR length(community) <= 200)
  AND (title IS NULL OR length(title) <= 300)
  AND length(text) <= 40000
  AND status IN ('draft', 'approved', 'prefilled', 'posted', 'removed', 'cancelled')
  AND (posted_url IS NULL OR (length(posted_url) <= 2048 AND posted_url ~ '^https://'))
  AND (note IS NULL OR length(note) <= 1000)
  AND (audit_id IS NULL OR length(audit_id) <= 128)
);
CREATE INDEX IF NOT EXISTS ext_actions_user_idx ON public.ext_actions (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.ext_actions_guard() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' THEN
    -- Every item starts as a draft; an approval can only be given afterwards.
    NEW.status := 'draft';
    NEW.approved_title := NULL; NEW.approved_text := NULL; NEW.approved_url := NULL; NEW.approved_at := NULL;
    NEW.prefilled_at := NULL; NEW.posted_at := NULL; NEW.removed_at := NULL;
    NEW.created_at := now();
    RETURN NEW;
  END IF;

  -- Nobody writes the approval columns directly, and the origin of a row is fixed.
  NEW.approved_title := OLD.approved_title; NEW.approved_text := OLD.approved_text;
  NEW.approved_url := OLD.approved_url; NEW.approved_at := OLD.approved_at;
  NEW.user_id := OLD.user_id; NEW.created_at := OLD.created_at;

  -- Changing what or where forgets the approval.
  IF NEW.text IS DISTINCT FROM OLD.text OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.target_url IS DISTINCT FROM OLD.target_url OR NEW.host IS DISTINCT FROM OLD.host THEN
    NEW.approved_title := NULL; NEW.approved_text := NULL; NEW.approved_url := NULL; NEW.approved_at := NULL;
    IF NEW.status IN ('approved', 'prefilled') THEN NEW.status := 'draft'; END IF;
  END IF;

  IF NEW.status = 'approved' AND NEW.approved_at IS NULL THEN
    IF length(NEW.text) = 0 THEN RAISE EXCEPTION 'ext_actions: an empty draft cannot be approved' USING ERRCODE = 'check_violation'; END IF;
    NEW.approved_title := NEW.title; NEW.approved_text := NEW.text; NEW.approved_url := NEW.target_url; NEW.approved_at := now();
  END IF;
  IF NEW.status = 'draft' THEN
    NEW.approved_title := NULL; NEW.approved_text := NULL; NEW.approved_url := NULL; NEW.approved_at := NULL;
  END IF;
  IF NEW.status = 'prefilled' AND NEW.approved_at IS NULL THEN
    RAISE EXCEPTION 'ext_actions: only an approved item can be prefilled' USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.status = 'prefilled' AND OLD.status IS DISTINCT FROM 'prefilled' THEN NEW.prefilled_at := now(); END IF;
  IF NEW.status = 'posted' AND OLD.status IS DISTINCT FROM 'posted' THEN NEW.posted_at := now(); END IF;
  IF NEW.status = 'removed' AND OLD.status IS DISTINCT FROM 'removed' THEN NEW.removed_at := now(); END IF;
  RETURN NEW;
END $$;
-- A trigger function is never called directly (EXECUTE is not checked when a trigger fires).
REVOKE ALL ON FUNCTION public.ext_actions_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS ext_actions_guard ON public.ext_actions;
CREATE TRIGGER ext_actions_guard BEFORE INSERT OR UPDATE ON public.ext_actions
  FOR EACH ROW EXECUTE FUNCTION public.ext_actions_guard();

ALTER TABLE public.ext_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ext_actions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ext_actions TO authenticated;
DROP POLICY IF EXISTS "ext: users manage own actions" ON public.ext_actions;
CREATE POLICY "ext: users manage own actions" ON public.ext_actions
  FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
