# CoursePortal

A student course portal built with React + Vite on the front end, an Express API, and PostgreSQL on Supabase. It deploys to Vercel as a static site plus one serverless function.

Sign-in uses **email and password only**. There's no SMS, no OTP, no email verification, no activation codes and no third-party API keys. Signing up creates the account immediately, and administrators can change anything about an account afterwards.

## Features

**Everyone**
- Sign up with just an email and a password. Sign in, sign out, change your password, and edit your name.
- Sessions are kept in a secure HttpOnly cookie for 7 days.
- Light and dark theme, and a layout that works on phones.

**Students**
- Browse courses with search, category and level filters, and sorting.
- Enroll in or drop a course. Seat limits are enforced, so a full course can't be oversubscribed.
- A dashboard showing "My courses" and suggestions.

**Administrators**
- An overview page with numbers, the most popular courses and recent activity.
- Create, edit and delete courses, each with a category, level, seat limit and description.
- See which students are enrolled in a course and export that list as CSV.
- A user list with search and filters. Edit any user's name, email, role or status, set their password, or delete them. Export the list as CSV.
- An activity log of sign-ins, account changes and course changes.

**Security**
- Passwords are hashed with bcrypt (cost 12).
- An account locks for 15 minutes after 5 wrong passwords.
- Sign-in and sign-up are rate-limited per IP address and per email, with counters stored in the database.
- State-changing requests must come from the portal's own website (CSRF protection), and every request goes through Helmet security headers.
- Roles are checked against the database on every request. The last remaining admin can't be demoted, disabled or deleted.
- Supabase's public Data API can't reach any table: RLS is on, there are no policies, and all grants are revoked.

## Project structure

```
api/index.js                 Vercel serverless entry -> Express app
server/
  config.js                  environment settings (missing values are reported at /api/health)
  db.js                      PostgreSQL pool with Supabase-compatible TLS
  app.js                     Express setup: security headers, sessions, routes
  middleware/                auth (sessions, roles), origin check, rate limits, errors
  routes/                    health, auth, courses, admin
  services/                  auth, users, courses, audit log (all SQL lives here)
  lib/                       validation, password hashing
  tests/                     node:test unit tests
src/
  main.jsx, App.jsx          providers and routes
  context/AuthContext.jsx    current user plus sign in/up/out
  services/api.js            fetch wrapper for /api
  components/                layout pieces, forms, modal, toast, confirm dialog...
  hooks/                     useAsync, useTheme
  lib/                       date formatting, CSV export
  layouts/MainLayout.jsx     sidebar and top bar
  pages/                     auth/, courses/, admin/, Dashboard, Profile, NotFound
supabase/migrations/         SQL migrations, run in order
```

## Setup

### 1. Database (Supabase)

Open **Supabase → SQL Editor**, paste the contents of
`supabase/migrations/20261206000000_email_password_auth.sql`, and click **Run**.

- You can run it more than once safely. It works on a database where the two older migrations were already applied, and on a brand-new one.
- It keeps all existing users, courses and profiles. It adds the new columns and tables (enrollments and audit log), deletes the old activation-code tables, and locks the tables away from Supabase's public API.

### 2. Environment variables

Only one setting is required: `DATABASE_URL`. Put it in `.env` locally and in Vercel's Environment Variables for the live site. Its value is Supabase → **Connect → Transaction pooler**, with your database password filled in.

On Vercel you can skip this step if the Supabase integration is connected. The integration sets `POSTGRES_URL` automatically, and the API reads that too.

Everything else is optional, including `SESSION_SECRET`; see `.env.example`.

### 3. Run locally

```bash
npm install
npm run dev:api     # API on http://localhost:3001
npm run dev         # app on http://localhost:5173 (proxies /api)
```

### 4. Make yourself an administrator

Sign up in the app, then run this in the Supabase SQL Editor:

```sql
UPDATE public.users SET role = 'admin' WHERE email = lower('you@example.com');
```

Sign out and sign in again. From then on you can promote other users from **Users** in the app.

## Deploying to Vercel

1. Import the repository. Vercel reads the build settings from `vercel.json`.
2. Under **Project Settings → Environment Variables**, add `DATABASE_URL` for Production and Preview. Alternatively, connect the Supabase integration under **Integrations**.
3. Deploy, then open `https://<your-app>.vercel.app/api/health`. It should show `"status": "ok"`.

You don't need `APP_ORIGINS` on Vercel. Requests from the same site are always allowed, and that includes preview URLs.

## Troubleshooting sign-in or sign-up

Open **`/api/health`** first. It reports the problem in plain words:

| What `/api/health` says | Fix |
|---|---|
| `No database connection string found` | Add `DATABASE_URL` in Vercel (Production ticked), then **redeploy** |
| `Database login failed` | Wrong password in `DATABASE_URL` |
| `database could not be reached` | Use the **Transaction pooler** string (port 6543), not the direct connection |
| `Secure database connection failed` | Remove `?sslmode=...` from the URL, or set `DATABASE_CA_CERT` |
| `Run the latest migration` | Run the migration in the SQL Editor (step 1) |

Accounts copied over from the old Supabase Auth setup have no password. Two ways to fix that: the person signs up again with the same email, which sets their password and keeps their data. Or an admin uses **Users → ⋯ → Set password**.

## API

All endpoints are under `/api`. Every endpoint except health and the sign-in/sign-up ones needs a session cookie.

| Method | Path | Who |
|---|---|---|
| GET | `/health` | anyone |
| POST | `/auth/register` `{ email, password }` | anyone |
| POST | `/auth/login` `{ email, password }` | anyone |
| POST | `/auth/logout` | anyone |
| GET / PATCH | `/auth/me` | signed in |
| POST | `/auth/change-password` | signed in |
| GET | `/courses`, `/courses/:id` | signed in |
| POST / PATCH / DELETE | `/courses`, `/courses/:id` | admin |
| POST / DELETE | `/courses/:id/enrollment` | student |
| GET | `/courses/:id/students` | admin |
| GET | `/admin/stats`, `/admin/users`, `/admin/audit-logs` | admin |
| PATCH / DELETE | `/admin/users/:id` | admin |
| POST | `/admin/users/:id/password` | admin |

## Scripts

```bash
npm test          # unit tests (no database needed)
npm run build     # production build into dist/
npm run start     # run the API without watch mode
```
