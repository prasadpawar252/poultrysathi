# Backup and restore

| What | How | Aim |
|---|---|---|
| Database | Point-in-time recovery of the managed service, plus a daily `pg_dump` stored in another account or region | Lose at most minutes; return within 1 hour |
| Photos | Versioning and lifecycle rules on the bucket | No loss |
| Redis | Append-only file | Not critical: jobs are planned again from the database |
| Phones | Unsent records stay on the phone and are sent after recovery. Repeats are not counted twice. | |

## Take a backup
```sh
MIGRATION_DATABASE_URL='postgresql://ps_owner:…' BACKUP_DIR=/backups KEEP_DAYS=14 deploy/scripts/backup.sh
```
It needs `pg_dump` 16 or later. It checks that the file can be read, writes a checksum, and deletes files older than `KEEP_DAYS`. Set `BACKUP_S3_URL=s3://bucket/path` to send a copy away (needs the AWS CLI). In Kubernetes, `backup.enabled=true` runs it daily at 02:00 India time onto a separate volume. That volume is in the same cluster, so also copy it elsewhere.

The backup contains names, phone numbers and salaries. Encrypt the place where it is kept and limit who can read it.

## Restore
The script restores only into an **empty** database, so a mistake cannot overwrite the live one.
```sh
createdb -h db-host -U ps_owner poultrysaathi_restored
RESTORE_DATABASE_URL='postgresql://ps_owner:…/poultrysaathi_restored' deploy/scripts/restore.sh /backups/poultrysaathi-….dump
```
1. Compare the printed counts of businesses and daily records with what you expect. *Tables without row security* must be 0.
2. Stop writing: `kubectl -n NAMESPACE scale deploy/poultrysaathi-api deploy/poultrysaathi-worker --replicas=0`. (With autoscaling, delete the API's HorizontalPodAutoscaler first; the next release makes it again.)
3. Point `DATABASE_URL` and `MIGRATION_DATABASE_URL` in the Secret to the restored database and run the Helm release again. Its job sets the application password and applies missing migrations.
4. Run `deploy/scripts/smoke.sh`, sign in, and check one farm. Keep the old database until you are sure.

## Drill
Do this every three months and write down the time it took. A drill on 24/12/2026 with demonstration and test farms gave back every row of all 77 tables unchanged (compared by checksum), kept row security on all of them, and refused a second restore into the same database.
