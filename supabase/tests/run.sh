#!/usr/bin/env bash
# Runs the migrations against a throwaway local Postgres (16+) and checks the database rules.
#   supabase/tests/run.sh
# Needs initdb/pg_ctl/psql (e.g. apt install postgresql). Uses a temp dir and a unix socket only.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
migrations="$here/../migrations"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$bin/initdb" ] || bin="$(dirname "$(command -v initdb)")"
work="$(mktemp -d)"
run_as=()
if [ "$(id -u)" = 0 ]; then run_as=(su postgres -c); chown postgres "$work"; chmod 755 "$work"; fi
pgctl() { if [ ${#run_as[@]} -gt 0 ]; then "${run_as[@]}" "$bin/pg_ctl $*"; else "$bin/pg_ctl" "$@"; fi; }
if [ ${#run_as[@]} -gt 0 ]; then "${run_as[@]}" "$bin/initdb -D $work/data -A trust -U postgres" >/dev/null
else "$bin/initdb" -D "$work/data" -A trust -U postgres >/dev/null; fi
pgctl "-D $work/data -o '-k $work -p 54329 -c listen_addresses=' -l $work/log -w start" >/dev/null
trap 'pgctl "-D $work/data -m fast stop" >/dev/null; rm -rf "$work"' EXIT

psql_db() { psql -h "$work" -p 54329 -U postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
for church_id_type in bigint text; do
    # each *_test.sql file gets its own fresh database
    for test in "$here"/*_test.sql; do
        name="$(basename "$test" .sql)"
        echo "== $name, church_id stored as $church_id_type"
        db="t_${name}_$church_id_type"
        psql_db -d postgres -c "create database $db"
        sed "s/CHURCH_ID_TYPE/$church_id_type/" "$here/stub.sql" | psql_db -d "$db" >/dev/null
        # apply every migration twice to check they're re-runnable
        for pass in 1 2; do
            for m in "$migrations"/*.sql; do psql_db -d "$db" -f "$m" >/dev/null 2>"$work/err" || { cat "$work/err"; exit 1; }; done
        done
        psql_db -d "$db" -f "$test" 2>&1 | grep -E '^(psql:.*)?(NOTICE|ERROR)' | sed -E 's/^psql:[^ ]+ //; s/NOTICE:  //'
    done
done
echo "ALL TESTS PASSED"
