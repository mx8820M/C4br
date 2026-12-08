-- Run after competer2_stub.sql + C4br's migrations, in one database: CompeteR-2's objects
-- must be exactly as they were.
\set ON_ERROR_STOP 1
DO $$
DECLARE src TEXT; n INT;
BEGIN
  SELECT prosrc INTO src FROM pg_proc WHERE proname = 'handle_new_user' AND pronamespace = 'public'::regnamespace;
  IF src NOT LIKE '%Beta is full%' THEN RAISE EXCEPTION 'FAIL: CompeteR-2''s handle_new_user was replaced'; END IF;
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles';
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL: policies on CompeteR-2''s profiles changed (% now)', n; END IF;
  SELECT count(*) INTO n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles';
  IF n <> 5 THEN RAISE EXCEPTION 'FAIL: columns of CompeteR-2''s profiles changed (% now)', n; END IF;
  SELECT count(*) INTO n FROM pg_tables WHERE schemaname = 'public' AND tablename NOT LIKE 'ext\_%' AND tablename <> 'profiles';
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL: C4br created a table without the ext_ prefix'; END IF;
  SELECT count(*) INTO n FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname NOT LIKE 'ext\_%' AND proname <> 'handle_new_user';
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL: C4br created a function without the ext_ prefix'; END IF;
  RAISE NOTICE 'OK: CompeteR-2''s profiles, policies and sign-up function untouched; only ext_ tables and functions added';
END $$;
