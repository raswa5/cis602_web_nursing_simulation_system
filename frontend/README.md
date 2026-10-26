# Frontend

React client for the CIS 602 application. Authentication is handled by
SuperTokens; user profile and application data come from the Express API.

## Setup

1. Copy `.env.example` to `.env`. Set `REACT_APP_API_URL` if the API is not at
   `http://localhost:4000`.
2. Install and run:

   ```bash
   npm install
   npm start
   ```

The app runs at `http://localhost:3000`. The API must allow this origin and
SuperTokens Core must be running for signup, sign-in, and protected pages.
