-- Access and constraint checks for the ext_ tables. Run by scripts/check-migrations.sh;
-- any FAIL line or error fails the check.
\set ON_ERROR_STOP 1

-- Constraints hold even for the service role.
DO $$ BEGIN
  INSERT INTO public.ext_policy_entries (host, max_grade) VALUES ('www.reddit.com', 2);
  RAISE EXCEPTION 'FAIL: a grade above 1 was accepted';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'OK: max_grade stops at 1';
END $$;
DO $$
DECLARE bad TEXT;
BEGIN
  FOREACH bad IN ARRAY ARRAY['*', 'com', 'https://x.com', 'evil.com/?q=reddit.com', '*.*.x.com', 'UPPER.com', 'a..b.com']
  LOOP
    BEGIN
      INSERT INTO public.ext_policy_entries (host) VALUES (bad);
      RAISE EXCEPTION 'FAIL: host % was accepted', bad;
    EXCEPTION WHEN check_violation THEN NULL;
    END;
  END LOOP;
  RAISE NOTICE 'OK: invalid host patterns are refused';
END $$;
INSERT INTO public.ext_policy_entries (host, blocked, note) VALUES ('*.example.org', true, 'test') ON CONFLICT (host) DO NOTHING;
INSERT INTO public.ext_policy_history (host, action, reason, changed_by) VALUES ('*.example.org', 'create', 'test', 'admin@x.test');
DO $$ BEGIN
  INSERT INTO public.ext_policy_history (host, action, reason, changed_by) VALUES ('x.com', 'rewrite', 'r', 'a');
  RAISE EXCEPTION 'FAIL: an unknown history action was accepted';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'OK: history actions are create/update/delete';
END $$;

-- Signed-in users and anonymous visitors can neither read nor write the policy tables.
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-0000-0000-00000000000a', 'a@x.test') ON CONFLICT DO NOTHING;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
DO $$ BEGIN
  PERFORM 1 FROM public.ext_policy_entries;
  RAISE EXCEPTION 'FAIL: a signed-in user could read ext_policy_entries';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users cannot read the policy entries';
END $$;
DO $$ BEGIN
  INSERT INTO public.ext_policy_entries (host, blocked) VALUES ('www.reddit.com', false);
  RAISE EXCEPTION 'FAIL: a signed-in user could write ext_policy_entries';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users cannot write the policy entries';
END $$;
DO $$ BEGIN
  INSERT INTO public.ext_policy_history (host, action, reason, changed_by) VALUES ('x.com', 'delete', 'forged', 'me');
  RAISE EXCEPTION 'FAIL: a signed-in user could write the history';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users cannot write the history';
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
  PERFORM 1 FROM public.ext_policy_history;
  RAISE EXCEPTION 'FAIL: anon could read the history';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: anon cannot read the history';
END $$;
RESET ROLE;

-- ── 002: channels, destinations, proposals, saved sites ──────────────────────────────
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-0000-0000-00000000000b', 'b@x.test') ON CONFLICT DO NOTHING;
INSERT INTO public.ext_destinations (name, kind, host, url, active) VALUES
  ('r/SaaS', 'community', 'www.reddit.com', 'https://www.reddit.com/r/SaaS', true),
  ('Retired forum', 'forum', 'old-forum.example.org', NULL, false)
  ON CONFLICT (host, name) DO NOTHING;
INSERT INTO public.ext_channels (user_id, name, host) VALUES ('00000000-0000-0000-0000-00000000000b', 'B''s channel', 'forum.example.org');
DO $$ BEGIN
  INSERT INTO public.ext_channels (user_id, name, host) VALUES ('00000000-0000-0000-0000-00000000000b', 'bad', 'evil.com/?q=reddit.com');
  RAISE EXCEPTION 'FAIL: a channel with an invalid host was accepted';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'OK: channel hosts must be host patterns';
END $$;

SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
INSERT INTO public.ext_channels (user_id, name, kind, host, daily_cap) VALUES (auth.uid(), 'My forum', 'forum', 'forum.example.org', 2);
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM public.ext_channels;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL: user A sees % channels (expected only their own)', n; END IF;
  RAISE NOTICE 'OK: users see only their own channels';
END $$;
DO $$ BEGIN
  INSERT INTO public.ext_channels (user_id, name, host) VALUES ('00000000-0000-0000-0000-00000000000b', 'planted', 'x.example.org');
  RAISE EXCEPTION 'FAIL: user A created a channel for user B';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users cannot create channels for others';
END $$;
DO $$ DECLARE n INT; BEGIN
  UPDATE public.ext_channels SET name = 'hijacked' WHERE user_id = '00000000-0000-0000-0000-00000000000b';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL: user A changed user B''s channel'; END IF;
  RAISE NOTICE 'OK: users cannot change others'' channels';
END $$;
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM public.ext_destinations;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL: user sees % destinations (expected 1 active)', n; END IF;
  RAISE NOTICE 'OK: users see only active destinations';
END $$;
DO $$ BEGIN
  INSERT INTO public.ext_destinations (name, host) VALUES ('spam', 'spam.example.org');
  RAISE EXCEPTION 'FAIL: a user could add a curated destination';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users cannot add curated destinations';
END $$;
INSERT INTO public.ext_proposals (user_id, kind, host, note) VALUES (auth.uid(), 'add_site', 'forum.example.org', 'great forum');
DO $$ BEGIN
  INSERT INTO public.ext_proposals (user_id, kind, host, status) VALUES (auth.uid(), 'add_site', 'x.example.org', 'approved');
  RAISE EXCEPTION 'FAIL: a user filed an already-approved proposal';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: proposals start pending';
END $$;
DO $$ BEGIN
  UPDATE public.ext_proposals SET status = 'approved';
  RAISE EXCEPTION 'FAIL: a user could approve a proposal';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users cannot decide proposals';
END $$;
INSERT INTO public.ext_user_sites (user_id, host) VALUES (auth.uid(), 'www.reddit.com');
DO $$ BEGIN
  INSERT INTO public.ext_user_sites (user_id, host) VALUES ('00000000-0000-0000-0000-00000000000b', 'www.reddit.com');
  RAISE EXCEPTION 'FAIL: user A saved a site for user B';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: users save only their own sites';
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
  PERFORM 1 FROM public.ext_destinations;
  RAISE EXCEPTION 'FAIL: anon could read destinations';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: anon cannot read destinations';
END $$;
DO $$ BEGIN
  PERFORM public.ext_is_host_pattern('x.com');
  RAISE EXCEPTION 'FAIL: anon could call ext_is_host_pattern';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK: anon cannot call the helper function';
END $$;
RESET ROLE;

-- ── 003: outbound actions and the approval guard ─────────────────────────────────────
INSERT INTO public.ext_actions (user_id, channel, host, target_url, text)
  VALUES ('00000000-0000-0000-0000-00000000000b', 'reddit', 'www.reddit.com', 'https://www.reddit.com/r/SaaS/submit', 'B''s draft');
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
INSERT INTO public.ext_actions (user_id, channel, host, target_url, text, status, approved_text, approved_at)
  VALUES (auth.uid(), 'reddit', 'www.reddit.com', 'https://www.reddit.com/r/SaaS/submit', 'Hello', 'prefilled', 'planted', now());
DO $$ DECLARE r public.ext_actions; BEGIN
  SELECT * INTO r FROM public.ext_actions;
  IF r.status <> 'draft' OR r.approved_text IS NOT NULL THEN RAISE EXCEPTION 'FAIL: an action was created approved (%)', r.status; END IF;
  RAISE NOTICE 'OK: actions start as drafts, approval cannot be planted';
END $$;
DO $$ BEGIN
  UPDATE public.ext_actions SET status = 'prefilled';
  RAISE EXCEPTION 'FAIL: an unapproved action was marked prefilled';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'OK: prefilled needs an approval';
END $$;
DO $$ DECLARE r public.ext_actions; BEGIN
  UPDATE public.ext_actions SET status = 'approved';
  SELECT * INTO r FROM public.ext_actions;
  IF r.approved_text <> 'Hello' OR r.approved_url <> 'https://www.reddit.com/r/SaaS/submit' OR r.approved_at IS NULL THEN RAISE EXCEPTION 'FAIL: the approval did not record the exact text and address'; END IF;
  UPDATE public.ext_actions SET approved_text = 'something else';
  SELECT * INTO r FROM public.ext_actions;
  IF r.approved_text <> 'Hello' THEN RAISE EXCEPTION 'FAIL: the approved text was changed directly'; END IF;
  UPDATE public.ext_actions SET text = 'Hello!';
  SELECT * INTO r FROM public.ext_actions;
  IF r.status <> 'draft' OR r.approved_at IS NOT NULL THEN RAISE EXCEPTION 'FAIL: editing kept the approval'; END IF;
  RAISE NOTICE 'OK: approval records the exact text and address and is lost on any edit';
END $$;
DO $$ DECLARE n INT; BEGIN
  SELECT count(*) INTO n FROM public.ext_actions;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL: user A sees % actions', n; END IF;
  UPDATE public.ext_actions SET note = 'x' WHERE user_id = '00000000-0000-0000-0000-00000000000b';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL: user A changed user B''s action'; END IF;
  RAISE NOTICE 'OK: users see and change only their own actions';
END $$;
DO $$ BEGIN
  INSERT INTO public.ext_actions (user_id, channel, host, target_url) VALUES (auth.uid(), 'reddit', '*.reddit.com', 'https://www.reddit.com/');
  RAISE EXCEPTION 'FAIL: an action accepted a wildcard host';
EXCEPTION WHEN check_violation THEN RAISE NOTICE 'OK: actions target one exact hostname';
END $$;
DO $$ BEGIN
  PERFORM public.ext_actions_guard();
  RAISE EXCEPTION 'FAIL: users can call the trigger function';
EXCEPTION WHEN insufficient_privilege OR feature_not_supported THEN RAISE NOTICE 'OK: the trigger function is not callable';
END $$;
RESET ROLE;
