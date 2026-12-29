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

# New database only:
npm run migrate

# Existing database with migrations 001-010 already applied: run this once instead:
# npm run migrate:baseline

npm run seed
npm start
```

For an existing database that already has migrations `001`–`010` applied, first verify
that `DATABASE_URL` points to that database and run `npm run migrate:baseline` once.
This verifies the required schema and delivery role, then records checksums without
executing the legacy migration SQL. Do not run the baseline command against a new or
unverified database. For a new database, `npm run migrate` applies pending SQL files
in filename order; subsequent runs skip matching applied files and reject changed
ones. Add future schema changes as new numbered files in `backend/db-scripts/migrations`.

Migrations are not run when the API starts. Apply them as an explicit deployment
operation, after taking an appropriate database backup. The GitHub Actions migration
workflow is manual and requires the protected `production` environment to be configured
with a `DATABASE_URL` secret and required reviewers.

The API runs at `http://localhost:5000` by default.

`npm run seed` populates the initial catalog data. It creates an Admin account only when both `DEFAULT_ADMIN_USERNAME` and `DEFAULT_ADMIN_PASSWORD` are configured in the ignored `backend/.env` file. Otherwise, create the first Admin through the app's first-time setup. Choose a unique password and never commit `backend/.env`. Existing accounts are not changed by seeding. Admins can manage accounts and all service, shop, and item masters. Stock Manager accounts are restricted to the Items / Products Master; the API enforces the same permissions.

Items support a customer-facing quantity description (for example, `serves 1 person`, `500 ml`, or `1 kg`), separate from the customer's purchase quantity selector.

Admins can create Delivery Boy accounts. Delivery Boy logins have a restricted placeholder dashboard and do not receive access to Admin or Stock Manager tools.

## WhatsApp order messages

After an order is saved, the cart opens a prefilled WhatsApp message to `+91 6281407746`. The message includes the order details and creation date/time in `DD-MM-YYYY` format. The customer reviews it and taps **Send** in WhatsApp; if the browser blocks the automatic tab, use the WhatsApp button in the order confirmation.
