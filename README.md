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

### 5. Sign in

With `SEED_DEMO_USERS=true` (the default), seeded users sign in with `DEMO_USER_PASSWORD` (default `DemoPass123`):

| Role    | Email |
|---------|-------|
| Admin   | admin@example.edu |
| Faculty | faculty1@example.edu, faculty2@example.edu, faculty3@example.edu |
| Student | student1@example.edu, student2@example.edu, student3@example.edu |

To create a real admin (admins cannot self-register):

```bash
make admin         # prompts for email, name and a hidden password
```

## Commands

| Command      | What it does |
|--------------|--------------|
| `make setup` | Create `.env` with generated secrets |
| `make up`    | Build and start everything |
| `make down`  | Stop containers (data is kept) |
| `make ps`    | Container status and health |
| `make logs`  | Follow logs |
| `make admin` | Create an admin account |
| `make reset` | **Delete all data** and re-seed from `database/*.sql` |
| `make lock`  | Regenerate lockfiles (test environment only, see below) |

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

1. In `.env`: `SEED_DEMO_USERS=false`, and set `API_DOMAIN`, `WEBSITE_DOMAIN` and `CLIENT_ORIGIN` to the public HTTPS URLs.
2. Put a reverse proxy with TLS (nginx, Caddy, or university IT's load balancer) in front of ports 3000 and 4000.
3. Create the first admin with `make admin`.
4. Back up the Docker volumes `cis602_web_nursing_simulation_system_mysql-data` and `cis602_web_nursing_simulation_system_supertokens-data`.
5. Never run `make lock` or `make reset` in production.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Set DB_PASSWORD in .env` | `.env` missing or a secret is blank: `make setup` |
| `npm ci` fails: lockfile out of sync | Regenerate in a test environment with `make lock`, test, commit |
| Backend logs `SuperTokens core version is not compatible` | `supertokens-node` and the core image in `docker-compose.yml` don't match; check the [compatibility table](https://supertokens.com/docs/community/compatibility) |
| Backend logs `Waiting for MySQL` | Normal on first start while seed data loads |
| Demo logins don't work | Check `SEED_DEMO_USERS=true` and `Demo login ready` in backend logs; otherwise `make reset` |
| Port already in use | Something else is on 3000, 3307, 3567 or 4000; stop it |
| Frontend calls an old API URL | `API_DOMAIN` is baked in at build time; run `make up` again |
| Changed `database/*.sql` but nothing changed | SQL runs only on an empty volume; `make reset` |

Email is optional: without `EMAIL_USER`/`EMAIL_PASS`, emails are skipped and logged.
