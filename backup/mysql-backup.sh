#!/bin/bash
# Dumps the app database and a copy of .env, since recovery needs both. Pass "once" to run a single backup and exit.
set -euo pipefail
umask 077

DEST=/backups/app-db
RETAIN_DAYS=${BACKUP_RETENTION_DAYS:-14}
INTERVAL_HOURS=${BACKUP_INTERVAL_HOURS:-24}
DB_NAME=${DB_NAME:-CIS602NURSSIM}

mkdir -p "$DEST"

backup_once() {
  local stamp tmp
  stamp=$(date +%Y%m%d-%H%M%S)
  tmp="$DEST/.app-db-$stamp.tmp"
  # MYSQL_PWD comes from the container environment, so the password never shows in the process list.
  mysqldump -h app-db -u root --single-transaction --routines --triggers --events \
    --databases "$DB_NAME" | gzip > "$tmp"
  mv "$tmp" "$DEST/app-db-$stamp.sql.gz"
  cp /config/.env "$DEST/env-$stamp.env"
  echo "$(date '+%F %T') wrote app-db-$stamp.sql.gz"
}

prune() {
  find "$DEST" -name 'app-db-*.sql.gz' -mtime +"$RETAIN_DAYS" -delete
  find "$DEST" -name 'env-*.env' -mtime +"$RETAIN_DAYS" -delete
}

if [ "${1:-}" = once ]; then
  backup_once
  prune
  exit 0
fi

while true; do
  if backup_once; then
    prune
  else
    echo "$(date '+%F %T') backup failed, will retry at the next interval" >&2
  fi
  sleep $((INTERVAL_HOURS * 3600))
done
