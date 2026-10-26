# CIS 602 Nursing Simulation System

## Run locally

1. Start the project databases and SuperTokens from the repository root:

   ```bash
   docker compose --env-file backend/.env up -d
   ```

2. Start the backend in one terminal:

   ```bash
   cd backend
   npm run dev
   ```

3. Start the frontend in another terminal:

   ```bash
   cd frontend
   npm start
   ```

The frontend is at `http://localhost:3000`; the backend is at
`http://localhost:4000`.

The backend uses the MySQL settings in `backend/.env`. Project MySQL runs on
port `3307`; the existing `mysql-cis602` container on port `3306` is separate.
SuperTokens uses PostgreSQL managed by Compose.
