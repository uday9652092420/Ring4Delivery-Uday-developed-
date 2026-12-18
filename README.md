# Ring4Delivery

A responsive daily essentials delivery application with a React/TypeScript frontend and Node/Express/PostgreSQL backend.

## Frontend

```powershell
cd frontend
npm install
npm start
```

## Backend

Create a PostgreSQL database, copy `backend/.env.example` to `backend/.env`, and set `DATABASE_URL`.

For the pgAdmin connection shown in the local setup, use:

```text
postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/Ring4Delivery
```

Replace `YOUR_POSTGRES_PASSWORD` in `backend/.env` with the password saved for the `postgres` role. The database name is case-sensitive when it was created with that exact casing.

```powershell
cd backend
npm install
# Run schema.sql and seed.sql in your PostgreSQL database
npm start
```

The API runs at `http://localhost:5000` by default.
