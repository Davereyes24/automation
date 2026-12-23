#!/usr/bin/env bash
# Throwaway Postgres runner for the VIA SQL tests.
# Starts a temporary Postgres 17 cluster, loads supabase/tests/via/stubs.sql,
# the VIA migration, then every supabase/tests/via/*.test.sql. Never touches
# any remote or live database. The cluster is always stopped and deleted.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGBIN="${PGBIN:-$REPO/../pgtools/pgsql/bin}"
PORT="${VIA_TEST_PORT:-54329}"
MIGRATION="$REPO/supabase/migrations/20261104090000_via_in_app.sql"
TESTDIR="$REPO/supabase/tests/via"

ext=""
[ -x "$PGBIN/initdb.exe" ] && ext=".exe"
INITDB="$PGBIN/initdb$ext"
PG_CTL="$PGBIN/pg_ctl$ext"
PSQL="$PGBIN/psql$ext"

to_native() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

DATA="$(mktemp -d)"
started=0
cleanup() {
  if [ "$started" = 1 ]; then
    "$PG_CTL" -D "$(to_native "$DATA")" -m immediate -w stop >/dev/null 2>&1 || true
  fi
  rm -rf "$DATA"
}
trap cleanup EXIT

"$INITDB" -D "$(to_native "$DATA")" -U postgres -A trust -E UTF8 --no-locale >/dev/null
"$PG_CTL" -D "$(to_native "$DATA")" -o "-p $PORT -c listen_addresses=localhost" \
  -l "$(to_native "$DATA")/server.log" -w start >/dev/null
started=1

run() {
  echo "== $(basename "$1")"
  "$PSQL" -X -q -h localhost -p "$PORT" -U postgres -d postgres \
    -v ON_ERROR_STOP=1 -f "$(to_native "$1")"
}

run "$TESTDIR/stubs.sql"
run "$MIGRATION"
for t in "$TESTDIR"/*.test.sql; do
  run "$t"
done

echo "VIA DB TESTS PASSED"
