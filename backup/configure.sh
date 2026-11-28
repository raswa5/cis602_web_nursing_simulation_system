#!/bin/bash
# Asks where backups go and how often, then saves the answers to .env.
set -euo pipefail
cd "$(dirname "$0")/.."

current() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- || true; }

set_var() {
  if grep -qE "^$1=" .env; then
    sed -i.bak "s|^$1=.*|$1=$2|" .env && rm -f .env.bak
  else
    echo "$1=$2" >> .env
  fi
}

ask_number() {
  local answer default=${2:-$3}
  while true; do
    read -rp "$1 [$default]: " answer
    answer=${answer:-$default}
    if [[ "$answer" =~ ^[1-9][0-9]*$ ]]; then
      echo "$answer"
      return
    fi
    echo "Enter a whole number of 1 or more." >&2
  done
}

default_dir=$(current BACKUP_DIR)
default_dir=${default_dir:-$HOME/backups}
read -rp "Backup folder [$default_dir]: " dir
dir=${dir:-$default_dir}
dir=${dir/#\~/$HOME}
case "$dir" in
  /*) ;;
  *) dir="$PWD/$dir" ;;
esac

interval=$(ask_number "Hours between backups" "$(current BACKUP_INTERVAL_HOURS)" 24)
retain=$(ask_number "Days to keep backups" "$(current BACKUP_RETENTION_DAYS)" 14)

mkdir -p "$dir/app-db" "$dir/supertokens"
chmod 700 "$dir" "$dir/app-db" "$dir/supertokens"

set_var BACKUP_DIR "$dir"
set_var BACKUP_INTERVAL_HOURS "$interval"
set_var BACKUP_RETENTION_DAYS "$retain"
set_var BACKUP_UID "$(id -u)"
set_var BACKUP_GID "$(id -g)"

echo "Backups go to $dir every $interval hour(s), kept for $retain day(s)."
echo "Run make up to apply a changed schedule."
echo "Backups contain personal data, and the sign-in backup also contains password hashes. Store that folder securely."
