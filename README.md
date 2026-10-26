# cis602_web_nursing_simulation_system

Scheduling platform for nursing simulation centers (rooms, instructors, sessions,
enrollment, attendance, feedback) with automatic room/instructor conflict detection.
Research context: [docs/research_proposal.md](docs/research_proposal.md).

| Component | Technology |
|-----------|------------|
| Frontend  | React 19 (Create React App), served by nginx in Docker |
| Backend   | Node.js 22, Express 4 |
| App data  | MySQL 8.0.36 |
| Auth      | SuperTokens 11 (EmailPassword + Session), backed by PostgreSQL 16 |

## Quick start (recommended: Docker only)

Requirements: Docker Engine with the Compose v2 plugin (`docker compose version` should work), `make` and `openssl`. No local Node.js needed.

On Linux (Ubuntu/Debian example):

```bash
sudo apt-get install -y make openssl docker-compose-plugin   # after installing Docker Engine: https://docs.docker.com/engine/install/
sudo usermod -aG docker "$USER"                               # run docker without sudo; log out and back in
```

```bash
make setup   # creates .env with random secrets (or: cp .env.example .env and fill in the 3 secrets)
make up      # builds and starts everything
```

Without `make` (e.g. Windows): copy `.env.example` to `.env`, set `DB_ROOT_PASSWORD`, `DB_PASSWORD`,
`SUPERTOKENS_API_KEY` (20+ letters/digits) and `SUPERTOKENS_DB_PASSWORD`, then run
`docker compose up -d --build`.

Open http://localhost:3000. First start takes a few minutes while MySQL loads the seed data.

### Demo logins

With `SEED_DEMO_USERS=true` (default in `.env.example`), all seeded users can sign in
with the password in `DEMO_USER_PASSWORD` (default `DemoPass123`):

| Role    | Email                  |
|---------|------------------------|
| Admin   | admin@example.edu      |
| Faculty | faculty1@example.edu, faculty2@example.edu, faculty3@example.edu |
| Student | student1@example.edu, student2@example.edu, student3@example.edu |

New students can also self-register. Faculty/admin accounts are created by seeding.

### Creating the first real admin

Admins cannot self-register. With the stack running (`make up`):

```bash
make admin        # prompts for email, name and a hidden password
```

Local dev equivalent: `cd backend && npm run create-admin`. Then sign in at the website; the admin can
create faculty and other users from **Manage Users**.

## Common tasks

| Command      | What it does |
|--------------|--------------|
| `make up`    | Build and start the full stack |
| `make down`  | Stop containers (data kept in Docker volumes) |
| `make logs`  | Follow logs |
| `make ps`    | Container status / health |
| `make reset` | **Delete all data** and re-create from `database/create.sql` + `database/insert.sql` |
| `make infra` | Start only MySQL + SuperTokens, for local development |
| `make lock`  | Regenerate `package-lock.json` files with Node 22 (via Docker) |

## Local development (hot reload)

Requires Node.js 22 (`nvm use` reads [.nvmrc](.nvmrc)).

```bash
make infra                        # MySQL on 127.0.0.1:3307, SuperTokens on 127.0.0.1:3567
cd backend && npm ci && npm run dev    # http://localhost:4000
cd frontend && npm ci && npm start     # http://localhost:3000 (second terminal)
```

The backend reads the repo-root `.env`; an optional `backend/.env` overrides it.
Stop any `make up` stack first (`make down`) so ports 3000/4000 are free.

## Reproducibility notes

- **Pinned versions:** Node 22 (`.nvmrc`, `engines`), MySQL 8.0.36, PostgreSQL 16 and SuperTokens 11 (image digests). Commit `package-lock.json` files (`make lock`) so `npm ci` installs identical dependency trees.
- **Deterministic data:** the database is initialised only from [database/create.sql](database/create.sql) and [database/insert.sql](database/insert.sql). All seed users are fictional. `make reset` returns to this exact baseline.
- **Seed scripts run only on an empty volume.** After editing the SQL files, run `make reset`.
- **Email** is optional. Without `EMAIL_USER`/`EMAIL_PASS`, emails are skipped and logged. Reminder emails are scheduled in memory and are lost if the backend restarts.

## Deploying for a department

1. On the server, set `API_DOMAIN`, `WEBSITE_DOMAIN` and `CLIENT_ORIGIN` in `.env` to the public URLs (HTTPS).
2. Set `SEED_DEMO_USERS=false`, use strong, unique secrets, and create the first admin with `make admin`.
3. Ports are bound to `127.0.0.1`; put a reverse proxy (nginx, Caddy, or university IT's load balancer) with TLS in front of ports 3000 and 4000.
4. Back up the `cis602_web_nursing_simulation_system_mysql-data` and `cis602_web_nursing_simulation_system_supertokens-data` Docker volumes.

## Troubleshooting

- **`Set DB_PASSWORD in .env`**: `.env` is missing or a secret is blank. Run `make setup`.
- **Backend logs `Waiting for MySQL`**: normal on first start; seed data is loading.
- **Can't log in with demo accounts**: check `SEED_DEMO_USERS=true` and the backend logs for `Demo login ready`. If the volumes predate this setup, run `make reset`.
- **Port already in use**: another MySQL/app is on 3000, 3307, 3567 or 4000. Stop it or change the host port in [docker-compose.yml](docker-compose.yml).
- **Changed `API_DOMAIN`, but the frontend still calls the old URL**: the URL is baked in at build time. Rebuild with `make up`.
