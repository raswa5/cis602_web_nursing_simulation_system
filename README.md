# cis602_web_nursing_simulation_system

Scheduling platform for nursing simulation centers (rooms, instructors, sessions,
enrollment, attendance, feedback) with automatic room/instructor conflict detection.
Research context: [docs/research_proposal.md](docs/research_proposal.md).

| Component | Technology |
|-----------|------------|
| Frontend  | React 19 (Create React App), served by nginx |
| Backend   | Node.js 22, Express 4 |
| App data  | MySQL 8.0.36 |
| Auth      | SuperTokens core 11.3 + PostgreSQL 16 |

Everything runs in Docker; no local Node.js is needed.

## Setup

### 1. Check requirements

```bash
docker --version
docker compose version
make --version
openssl version
docker ps          # must work without sudo
```

If `docker ps` says "permission denied": `sudo usermod -aG docker "$USER"`, then log out and back in.

### 2. Create `.env`

```bash
make setup
```

Creates `.env` (readable only by you) with generated secrets. Never commit it.

### 3. Start the stack

```bash
make up
```

The first build takes a few minutes. Then check:

```bash
make ps                                  # all services Up; backend becomes (healthy)
docker compose logs backend | tail -15   # MySQL connected -> SuperTokens reachable -> Server running
curl -s localhost:4000/health            # {"status":"ok"}
```

### 4. Open the website

Ports are bound to `127.0.0.1`. From your laptop, open an SSH tunnel to the server and keep it open:

```bash
ssh -L 3000:localhost:3000 -L 4000:localhost:4000 <user>@<server>
```

Then browse to http://localhost:3000.

### 5. Create the first admin and sign in

The seed data contains rooms and session templates only; there are no users. There is no
self sign-up: every account is created by an administrator, so create the first admin:

```bash
make admin         # prompts for email, name and a hidden password
```

### 6. Onboard students and faculty

In **Manage Users**, click **Upload Users (JSON)** (use **Download template** for the format):

```json
{
  "students": [
    { "name": "Jane Doe", "email": "jane.doe@cis602.edu", "department": "Nursing", "semester": 1 },
    { "name": "Sam Lee", "email": "sam.lee@cis602.edu", "department": "Nursing", "semester": 3 }
  ],
  "faculty": [
    { "name": "Dr. John Smith", "email": "john.smith@cis602.edu", "department": "Nursing" }
  ]
}
```

- Up to 500 users per file. The role comes from the section (`students` or `faculty`); either section may be omitted.
- `name` and `email` are required; `department` defaults to Nursing.
- `semester` (1-4) is optional and applies to students only.
- A flat array with a `role` on each row (`student` or `faculty`) is also accepted.
- Existing emails and invalid rows are skipped and reported; the rest are created.
- Each new user is emailed a temporary password (valid `TEMP_PASSWORD_DAYS`, default 7) and must set a
  new password at first sign-in. If email is not configured, the admin is shown the temporary passwords once.
- The button on a user issues a new temporary password (e.g. after it expired).

## Commands

| Command      | What it does |
|--------------|--------------|
| `make setup` | Create `.env` with generated secrets |
| `make up`    | Build and start everything |
| `make down`  | Stop containers (data is kept) |
| `make ps`    | Container status and health |
| `make logs`  | Follow logs |
| `make admin` | Create an admin account |
| `make clean` | **Delete all data** and re-seed from `database/*.sql` |
| `make update-data` | Run `database/update.sql` against the running database, without restarting containers. It only seeds data, so new tables must already exist (`create.sql` on a fresh volume). Write statements that are safe to repeat (`INSERT IGNORE`, or a `WHERE` that matches only rows still to change). The current file seeds equipment and past VR sessions (1 Sep to 15 Nov 2026, owned by semester 1 and 2 students); the VR seed first removes any faculty-owned VR sessions in that range from earlier runs, and is skipped if student-owned ones already exist |
| `make uninstall` | **Delete everything**: containers, database and login data, built images, and `.env`. Backup files are kept. Returns to the state before `make setup` (source code is kept) |
| `make backup` | Take a database backup now (MySQL and SuperTokens) |
| `make backup-config` | Change the backup folder, interval and retention |
| `make lock`  | Regenerate lockfiles (test environment only, see below) |

## Backups

`make setup` asks where backups should be saved (default `~/backups`, for example `/home/app/backups` on the VM, outside the repo), how often to make them (default every 24 hours) and how long to keep them (default 14 days). A single `backup` container runs `backup/backup.py`, which dumps both databases:

- the application database (`app-db/` in the backup folder), which holds names, emails, enrollments, attendance and feedback, but no passwords
- the sign-in database (`supertokens/`), which holds password hashes and login sessions

The `.env` file is not backed up. Keep a copy of your `.env` somewhere safe yourself, because a restore needs the same secrets (`DB_PASSWORD`, `SUPERTOKENS_API_KEY`) and `make uninstall` deletes `.env`. Change any setting later with `make backup-config`; it applies after `make up`.

Both backups contain personal data, and the sign-in backup also has password hashes. Store the folder on an encrypted, access-controlled disk. The backup containers run as the user who ran `make setup` (`BACKUP_UID` and `BACKUP_GID` in `.env`), so you can read the files without `sudo`. Backups made before this change are owned by root; fix them once with `sudo chown -R "$USER" "<backup folder>"`.

To restore (this overwrites the current data). Replace `<backup folder>` with your folder from `.env` (`BACKUP_DIR`):

```sh
# Application database
gunzip -c "<backup folder>/app-db/<file>.sql.gz" | docker compose exec -T app-db sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD"'

# Sign-in database (restore into the existing supertokens database)
gunzip -c "<backup folder>/supertokens/<file>.sql.gz" | docker compose exec -T supertokens-db sh -c 'psql -U supertokens -d supertokens'
```

Restore both, then run `make up`.

## Updating dependencies

`backend/package-lock.json` and `frontend/package-lock.json` pin the exact package versions that were
tested. Commit them; builds use `npm ci`, which installs exactly those versions.

**Run `make lock` only in a test environment, never in production.** To update:

1. In a test environment: `make lock`, then `make up` and test the application.
2. If everything works, commit and push the new lockfiles.
3. In production: `git pull && make up`.

Base images in [docker-compose.yml](docker-compose.yml) and the Dockerfiles are updated the same way:
change the version, test, commit, deploy.

## Production checklist

1. In `.env`: set `API_DOMAIN`, `WEBSITE_DOMAIN` and `CLIENT_ORIGIN` to the public HTTPS URLs.
2. Put a reverse proxy with TLS (nginx, Caddy, or university IT's load balancer) in front of ports 3000 and 4000.
3. Create the first admin with `make admin`.
4. Keep the backup folder on a separate, encrypted disk or copy it off-site regularly. `make backup` takes a backup on demand. Also back up the Docker volumes `cis602_web_nursing_simulation_system_mysql-data` and `cis602_web_nursing_simulation_system_supertokens-data` if IT has a volume-level backup.
5. Never run `make lock` or `make clean` in production.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Set DB_PASSWORD in .env` | `.env` missing or a secret is blank: `make setup` |
| `npm ci` fails: lockfile out of sync | Regenerate in a test environment with `make lock`, test, commit |
| Backend logs `SuperTokens core version is not compatible` | `supertokens-node` and the core image in `docker-compose.yml` don't match; check the [compatibility table](https://supertokens.com/docs/community/compatibility) |
| Backend logs `Waiting for MySQL` | Normal on first start while seed data loads |
| Port already in use | Something else is on 3000, 3307, 3567 or 4000; stop it |
| Frontend calls an old API URL | `API_DOMAIN` is baked in at build time; run `make up` again |
| Changed `database/*.sql` but nothing changed | `create.sql` and `insert.sql` run only on an empty volume (`make clean`). To change existing data, put the SQL in `database/update.sql` and run `make update-data`. New tables or columns need their own `CREATE TABLE` or `ALTER TABLE` run first |

Email is optional: without `EMAIL_USER`/`EMAIL_PASS`, emails are skipped and logged.
