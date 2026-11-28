#!/usr/bin/env python3
"""Dumps the app database and the SuperTokens database into /backups, then deletes old dumps.

Run with "once" for a single backup. Without arguments it repeats every BACKUP_INTERVAL_HOURS.
"""
import gzip
import os
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

BACKUP_ROOT = Path("/backups")
RETAIN_DAYS = int(os.environ.get("BACKUP_RETENTION_DAYS", "14"))
INTERVAL_HOURS = int(os.environ.get("BACKUP_INTERVAL_HOURS", "24"))
DB_NAME = os.environ.get("DB_NAME", "CIS602NURSSIM")

# Passwords come from MYSQL_PWD and PGPASSWORD in the container environment, so they never appear in the process list.
JOBS = [
    ("app-db", "app-db", [
        "mysqldump", "-h", "app-db", "-u", "root", "--skip-ssl",
        "--single-transaction", "--routines", "--triggers", "--events",
        "--databases", DB_NAME,
    ]),
    # Only the supertokens database is dumped, not cluster roles, so a restore keeps the password from the current .env.
    ("supertokens", "supertokens", [
        "pg_dump", "-h", "supertokens-db", "-U", "supertokens", "--clean", "--if-exists", "supertokens",
    ]),
]


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def dump(folder, prefix, cmd):
    dest = BACKUP_ROOT / folder
    dest.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    tmp = dest / f".{prefix}-{stamp}.tmp"
    final = dest / f"{prefix}-{stamp}.sql.gz"
    try:
        with gzip.open(tmp, "wb") as out:
            subprocess.run(cmd, stdout=out, check=True)
        tmp.replace(final)
    except (subprocess.CalledProcessError, OSError) as err:
        tmp.unlink(missing_ok=True)
        print(f"{now()} {prefix} backup failed: {err}", file=sys.stderr)
        return False
    print(f"{now()} wrote {final.name}")
    return True


def prune(folder, prefix):
    cutoff = time.time() - RETAIN_DAYS * 86400
    for old in (BACKUP_ROOT / folder).glob(f"{prefix}-*.sql.gz"):
        if old.stat().st_mtime < cutoff:
            old.unlink()


def run_all():
    ok = True
    for folder, prefix, cmd in JOBS:
        if dump(folder, prefix, cmd):
            prune(folder, prefix)
        else:
            ok = False
    return ok


if __name__ == "__main__":
    os.umask(0o077)
    if sys.argv[1:] == ["once"]:
        sys.exit(0 if run_all() else 1)
    while True:
        run_all()
        time.sleep(INTERVAL_HOURS * 3600)
