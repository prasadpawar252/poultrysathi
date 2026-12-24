#!/usr/bin/env bash
# Takes a consistent copy of the database and checks that the file can be read back.
# Needs: MIGRATION_DATABASE_URL (owner role).  Optional: BACKUP_DIR, KEEP_DAYS, BACKUP_S3_URL (s3://bucket/path), S3_ENDPOINT
set -euo pipefail
: "${MIGRATION_DATABASE_URL:?Set MIGRATION_DATABASE_URL to the owner connection}"
dir="${BACKUP_DIR:-./backups}"; mkdir -p "$dir"; file="$dir/poultrysaathi-$(date -u +%Y%m%dT%H%M%SZ).dump"
umask 077
pg_dump --format=custom --compress=6 --no-owner --dbname="$MIGRATION_DATABASE_URL" --file="$file.part"
tables=$(pg_restore --list "$file.part" | grep -c 'TABLE DATA')
[ "$tables" -gt 50 ] || { echo "Backup has only $tables tables. Keeping $file.part for inspection." >&2; exit 1; }
mv "$file.part" "$file"; ( cd "$dir" && sha256sum "$(basename "$file")" > "$(basename "$file").sha256" )
if [ -n "${BACKUP_S3_URL:-}" ]; then for f in "$file" "$file.sha256"; do aws ${S3_ENDPOINT:+--endpoint-url "$S3_ENDPOINT"} s3 cp "$f" "${BACKUP_S3_URL%/}/$(basename "$f")" --sse AES256; done; fi
find "$dir" -maxdepth 1 -name 'poultrysaathi-*.dump*' -mtime "+${KEEP_DAYS:-14}" -delete
echo "Backup ready: $file ($tables tables)"
