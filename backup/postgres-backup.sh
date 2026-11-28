#!/bin/bash
# Dumps the SuperTokens login database (users, sessions, password hashes). Pass "once" to run a single backup and exit.
set -euo pipefail
umask 077

DEST=/backups/supertokens
RETAIN_DAYS=${BACKUP_RETENTION_DAYS:-14}
INTERVAL_HOURS=${BACKUP_INTERVAL_HOURS:-24}

mkdir -p "$DEST"

backup_once() {
  local stamp tmp
  stamp=$(date +%Y%m%d-%H%M%S)
  tmp="$DEST/.supertokens-$stamp.tmp"
  # PGPASSWORD comes from the container environment, so it never shows in the process list.
  # Only the supertokens database is dumped, not the cluster roles, so a restore keeps the password from the current .env.
  pg_dump -h supertokens-db -U supertokens --clean --if-exists supertokens | gzip > "$tmp"
  mv "$tmp" "$DEST/supertokens-$stamp.sql.gz"
  echo "$(date '+%F %T') wrote supertokens-$stamp.sql.gz"
}

prune() {
  find "$DEST" -name 'supertokens-*.sql.gz' -mtime +"$RETAIN_DAYS" -delete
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
