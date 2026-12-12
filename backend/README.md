# Backend

DNDScribe's backend is [Supabase](https://supabase.com). Everything about it lives in `backend/supabase/`: config, SQL migrations, Edge Functions, and seed data. The Supabase CLI is a dev dependency of this folder, so everyone uses the same version.

## Prerequisites

- **Node.js 20+.** It ships with Corepack, which installs the pinned pnpm version for you.
- **Docker Desktop**, running. The local stack is a set of Docker containers. On Windows, use the WSL 2 backend.
- **A Discord application** for login. Only needed to sign in with Discord locally.

## 1. Install

```bash
cd backend
corepack enable      # once per machine: makes `pnpm` available at the version in package.json
pnpm install         # installs the Supabase CLI into node_modules
pnpm supabase --version
```

Run every CLI command from `backend/` as `pnpm supabase <command>`.

## 2. Set up Discord login

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create an application (or use the team's).
2. Under **OAuth2 → Redirects**, add:
   - `http://127.0.0.1:54321/auth/v1/callback` (local stack)
   - `https://<project-ref>.supabase.co/auth/v1/callback` (hosted project, once it exists)
3. Copy the env template and fill in the **Client ID** and **Client Secret** from the OAuth2 page:

   ```bash
   cp supabase/.env.example supabase/.env
   ```

   The CLI reads `supabase/.env` for the `env(...)` values in `supabase/config.jsonc`. The file is git-ignored; never commit it.

## 3. Start the local stack

```bash
pnpm supabase start
```

The first run downloads the Docker images (a few GB), so it takes several minutes. When it finishes, it prints the URLs and keys. Show them again any time with `pnpm supabase status`.

| Service | URL |
|---|---|
| API (what the frontend and `supabase-js` use) | http://127.0.0.1:54321 |
| Studio (database dashboard) | http://127.0.0.1:54323 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Email testing (Mailpit) | http://127.0.0.1:54324 |

**For the frontend:** use the API URL and the public (anon/publishable) key from `pnpm supabase status`. Never use the secret/service-role key in the frontend.

## 4. Everyday commands

| Command | What it does |
|---|---|
| `pnpm supabase start` / `stop` | Start or stop the local stack. `stop` keeps your data |
| `pnpm supabase status` | Show local URLs and keys |
| `pnpm supabase migration new <name>` | Create an empty SQL migration in `supabase/migrations/` |
| `pnpm supabase db reset` | Wipe the local database, re-run all migrations, then `seed.sql` |
| `pnpm supabase gen types typescript` | Print TypeScript types for the local schema (`--remote` for the hosted one) |
| `pnpm supabase test db` | Run the pgTAP tests in `supabase/tests/` |
| `pnpm supabase functions serve` | Run Edge Functions locally |

**Rule:** every database change is a migration file. Don't change tables, policies, buckets, or cron jobs only in Studio or the dashboard. If you do, copy the change into a migration the same day.

## 5. Connect the hosted project

Do this once the team has a hosted project.

1. In the [Supabase dashboard](https://supabase.com/dashboard), create a project (free plan). Save the **database password** somewhere safe.
2. Log in and link this folder to it:

   ```bash
   pnpm supabase login
   pnpm supabase link --project-ref <project-ref>   # the ref is in the project's URL
   ```

3. Push the migrations: `pnpm supabase db push`. It asks for the database password if it needs one.
4. In the dashboard, under **Authentication → Sign In / Providers → Discord**, turn Discord on and paste the same Client ID and Secret.
5. Set the hosted login redirect for the frontend (steps in the root `CLAUDE.md`, "Frontend setup").

## What's committed

| Committed | Not committed |
|---|---|
| `package.json`, `pnpm-lock.yaml` | `node_modules/` |
| `supabase/config.jsonc`, `migrations/`, `functions/`, `tests/`, `seed.sql` | `supabase/.env`, `backend/.env`, any other `.env*` except `.env.example` |
| `.env.example` files | `supabase/.temp/`, `supabase/.branches/` (CLI state, ignored by `supabase/.gitignore`) |

## Troubleshooting

- **"Cannot connect to the Docker daemon":** start Docker Desktop and try again.
- **Port already in use:** another local Supabase project is running. Stop it with `pnpm supabase stop --project-id <its id>`, or stop all with `pnpm supabase stop --all`.
- **Discord login says the provider is disabled or the client ID is empty:** `supabase/.env` is missing or wasn't filled in. Restart the stack after editing it (`stop`, then `start`).
