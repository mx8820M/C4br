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
