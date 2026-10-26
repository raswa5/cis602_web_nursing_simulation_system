# Backend

The backend connects to the app's MySQL database and SuperTokens Core. Set the
database and SuperTokens values in `.env`.

Start the databases and SuperTokens from the repository root:

```bash
docker compose --env-file backend/.env up -d
```

Start the backend from this directory:

```bash
npm run dev
```

The API runs at `http://localhost:4000`. Its health endpoint is `/`.
