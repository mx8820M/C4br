#!/usr/bin/env bash
# Checks the migrations in the two places they must work, each in a throwaway
# database:
#   standalone  a standalone Supabase project (development)
#   shared      CompeteR-2's project (supabase/tests/competer2_stub.sql stands
#               in for its colliding tables and its sign-up function)
# Every migration is applied twice (they must be idempotent: the Supabase SQL
# editor is run by hand), then the RLS checks run, and in the shared database
# the check that CompeteR-2's objects were left alone.
# Uses the PG* environment variables for the connection:
#   PGHOST=localhost PGUSER=postgres PGPASSWORD=… scripts/check-migrations.sh
set -euo pipefail
cd "$(dirname "$0")/.."

DBS=()
trap 'for d in "${DBS[@]}"; do psql -q -d postgres -c "DROP DATABASE IF EXISTS $d" >/dev/null; done' EXIT

# Runs a SQL file; prints its output; fails on an error or a FAIL line.
check() {
  local db=$1 file=$2 out
  if ! out=$(psql -q -t -v ON_ERROR_STOP=1 -d "$db" -f "$file" 2>&1) || echo "$out" | grep -q "FAIL"; then
    echo "$out" | grep -v "^$"; echo "FAILED: $file"; exit 1
  fi
  echo "$out" | grep -v "^$" | sed 's/^psql:[^ ]* NOTICE: */  /'
}

scenario() {
  local name=$1; shift
  local db="c4br_${name}_$$"
  DBS+=("$db")
  psql -q -v ON_ERROR_STOP=1 -d postgres -c "CREATE DATABASE $db"
  echo "== $name"
  for f in "$@"; do psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$f" >/dev/null; done
  for pass in 1 2; do
    for f in supabase/migrations/*.sql; do
      if ! log=$(psql -q -v ON_ERROR_STOP=1 -d "$db" -1 -f "$f" 2>&1); then
        echo "$log" | grep -v NOTICE; echo "FAILED: $f (pass $pass)"; exit 1
      fi
    done
  done
  echo "  migrations applied twice"
  check "$db" supabase/tests/rls_check.sql
  if [ "$name" = shared ]; then check "$db" supabase/tests/shared_check.sql; fi
}

scenario standalone supabase/tests/supabase_stub.sql
scenario shared     supabase/tests/supabase_stub.sql supabase/tests/competer2_stub.sql
echo "All migration checks passed"
