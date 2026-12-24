#!/usr/bin/env bash
# Restores a backup into an EMPTY database. It refuses to touch a database that already has tables.
# Usage: RESTORE_DATABASE_URL=postgresql://owner:…@host/new_database restore.sh backup.dump
set -euo pipefail
file="${1:?Give the backup file}"; : "${RESTORE_DATABASE_URL:?Set RESTORE_DATABASE_URL to an empty database}"
[ ! -f "$file.sha256" ] || ( cd "$(dirname "$file")" && sha256sum -c "$(basename "$file").sha256" )
count=$(psql "$RESTORE_DATABASE_URL" -Atqc "select count(*) from information_schema.tables where table_schema = 'public'")
[ "$count" = 0 ] || { echo "The target already has $count tables. Create a new empty database first." >&2; exit 1; }
psql "$RESTORE_DATABASE_URL" -qc "do \$\$ begin if not exists (select 1 from pg_roles where rolname = 'ps_app') then create role ps_app nologin nosuperuser nobypassrls; end if; end \$\$"
pg_restore --no-owner --exit-on-error --single-transaction --dbname="$RESTORE_DATABASE_URL" "$file"
psql "$RESTORE_DATABASE_URL" -Atq <<'SQL'
select 'businesses: ' || count(*) from "Tenant";
select 'daily records: ' || count(*) from "DailyRecord";
select 'tables without row security: ' || count(*) from information_schema.columns c join pg_class k on k.relname = c.table_name and k.relnamespace = 'public'::regnamespace where c.table_schema = 'public' and c.column_name = 'tenantId' and not k.relrowsecurity;
SQL
echo "Restored. Now run the release job against this database (it sets the application password), then point DATABASE_URL to it."
