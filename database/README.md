# Database

Project MySQL runs in Docker on port `3307` and stores application data in
`CIS602NURSSIM`. The existing `mysql-cis602` container on port `3306` is
separate.

Start the project database from the repository root:

```bash
docker compose --env-file backend/.env up -d app-db
```

On its first startup, MySQL creates the database and applies `create.sql`.
Database settings for the backend are in `backend/.env` (`DB_HOST=127.0.0.1`,
`DB_PORT=3307`).

SuperTokens uses its own PostgreSQL database, also managed by Docker Compose.
