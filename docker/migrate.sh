#!/bin/bash
# Applies new files from supabase/migrations, each in one transaction. Safe to run on every start.
set -euo pipefail
sql() { psql -v ON_ERROR_STOP=1 -qAt "$@"; }
sql -c "create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);" 2>/dev/null
for f in /migrations/*.sql; do
  name=$(basename "$f" .sql); version=${name%%_*}
  [ -n "$(sql -c "select 1 from supabase_migrations.schema_migrations where version = '$version'")" ] && continue
  echo "Applying $name"
  sql -1 -f "$f" -c "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '${name#*_}')"
done
sql -c "notify pgrst, 'reload schema'"
echo "Database is up to date"
