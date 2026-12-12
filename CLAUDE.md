# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current state

Only `backend/` has been started: a Supabase project (`backend/supabase/`, from `supabase init`) with Discord login configured and the CLI as a dev dependency. M0 migrations (profiles, Books, members, invites, `book_role()`, RLS, membership RPCs) are in `backend/supabase/migrations/` with pgTAP tests in `backend/supabase/tests/`; generated types are in `packages/shared/src/database.types.ts`. No app code yet. Everything else below is the **planned** design from `docs/`. Items marked **[proposal]** in `docs/IMPLEMENTATION_DETAILS.md` can still change. If you build something differently, update the docs so they still match the code.

- `docs/PROJECT_SPEC.md`: what and why. Features, roles, milestones (M0–M4, M3.5, stretch S1), and open questions.
- `docs/DECISIONS_LOG.md`: design decisions and why. **Git-ignored** (local only), so it may be missing in a fresh clone. When you make a design decision, add a row there and don't commit the file.
- `docs/IMPLEMENTATION_DETAILS.md`: how. Schema, RLS permission table, recording pipeline, bot auto-end, scheduling polls and Linq texts, and the testing plan.


Ownership: Jaz owns the Supabase backend, texts, worker and bot. Savannah owns the frontend and **chooses its stack**. Don't assume a frontend framework; §10 of the implementation doc is only a proposal. Migrations that change tables the frontend reads need a review from both.

## Frontend setup (connecting to Supabase)

- **URL and key:** use the API URL and the public (anon/publishable) key from `pnpm supabase status` (run in `backend/`; local API is `http://127.0.0.1:54321`). Never put the secret/service-role key in the frontend.
- **Login redirect allow-list.** Login has two redirects: Discord → Supabase (`/auth/v1/callback`, already configured in the Discord portal; don't touch it) and Supabase → the frontend. Supabase only redirects to URLs on its allow-list, so whenever the frontend's dev URL is set up or changes, update:
  - **Local:** in `backend/supabase/config.jsonc` (`auth` section), set `site_url` and `additional_redirect_urls` to the frontend dev server's URL exactly as the browser shows it (`localhost` ≠ `127.0.0.1`, `http` ≠ `https`), e.g. `"site_url": "http://localhost:5173"` and `"additional_redirect_urls": ["http://localhost:5173"]`. The current `127.0.0.1:3000` values are Supabase defaults, not a real frontend. Then from `backend/`: `pnpm supabase stop && pnpm supabase start`.
  - **Hosted:** Dashboard → Authentication → URL Configuration. Site URL = the deployed frontend URL (the dev URL until one exists); add the dev URL under Redirect URLs if developing against the hosted project.
- **Starting login:** `supabase.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: window.location.origin } })`. `redirectTo` must be on the allow-list.
- **Check:** login → approve on Discord → back on the app's own URL, and `supabase.auth.getSession()` returns a session.

## Planned commands

```bash
# Supabase lives in backend/; run these from backend/ (setup: backend/README.md)
corepack enable && pnpm install   # once: pinned pnpm + Supabase CLI (dev dependency)
pnpm supabase start           # local Postgres, Auth, Storage, Realtime, Studio (Docker)
pnpm supabase db reset        # apply backend/supabase/migrations + seed.sql
pnpm supabase functions serve # Edge Functions locally
pnpm supabase gen types typescript > ../packages/shared/src/database.types.ts   # after every migration
pnpm supabase test db         # pgTAP tests for RLS and Postgres functions
ngrok http 54321              # M2+: public URL for the Linq webhook
pnpm --filter worker dev      # M3: recording worker (runs on Jaz's always-on home PC)
pnpm --filter bot dev         # M3.5: Discord bot (runs next to the worker)
pnpm test                     # Vitest unit tests
pnpm test:e2e                 # Playwright against the local Supabase stack
pnpm supabase db push && pnpm supabase functions deploy   # from backend/: deploy to the hosted project
```

## Architecture

**Supabase is the backend; there is no API server.** The frontend uses `supabase-js` with generated types against Postgres directly. Side effects are `SECURITY DEFINER` Postgres functions called with `rpc()`. Anything that talks to Linq or Discord is an Edge Function (Deno). Background work runs on Supabase Cron + Queues (pgmq). Don't add Redis, BullMQ, Fastify or an OpenAPI layer.

Long-running work that Edge Functions can't handle runs in `apps/worker` (ffmpeg, Whisper, merge, recap) and `apps/bot` (Discord voice). Both run **on Jaz's always-on home PC (no GPU)**, using the service-role key from a local `.env`. The worker only makes outgoing connections (it polls the `recordings` queue).

### Object storage (IMPLEMENTATION_DETAILS §14)

Hosting stays on Supabase; the only planned switch is file storage to S3. All file access goes through the `ObjectStore` interface in `packages/shared` (`OBJECT_STORE=supabase|s3`). The frontend only uses signed URLs from the `sign-upload` / `sign-download` Edge Functions, which do the permission checks. The database stores keys, never URLs. Never call Supabase Storage directly from feature code, and don't rely on Storage RLS policies.

### Invariants

- **Permissions are RLS.** Every `public` table has RLS enabled, and every policy goes through `book_role(book_id)` (DM / PLAYER / VIEWER / null). Players must never receive: `DM_ONLY` contributions (other than their own), `hidden_by_dm` contributions, draft recaps, or transcripts. Each row of the permission table in IMPLEMENTATION_DETAILS §5 gets a pgTAP test per role.
- **Data clients must never read lives outside RLS-filtered tables.** Phone numbers go in the `private` schema (Edge Functions only). The Discord channel webhook URL goes in `book_secrets` (DM-only). The service-role key never goes to the frontend.
- **Recording consent is non-negotiable.** `start_processing` drops tracks from members without `recording_consent`. The bot never subscribes to a user's audio until that user clicks the consent button. Raw audio is deleted right after transcription on the free plan.
- **Membership:** joining is only through `accept_invite()` (invites can't grant DM). A trigger keeps at least one DM per Book (`LAST_DM`); the last DM's only other way out is `delete_book()`. Deleting an account keeps contributions with `author_id` null, shown as "Former member", and cascades personal data.
- **Session Pages are append-only.** Each user writes a private `note_drafts` row. `submit_draft()` copies it into a `contributions` row and clears it. Authors edit or delete only their own contributions, and only DMs can toggle `hidden_by_dm`.
- **Prompts are immutable once published.** Add `packages/prompts/<kind>/vN.md` as a new file instead of editing an old version. Every `ai_recaps` row stores its `prompt_version`.
- **Realtime means refetch.** Realtime applies RLS. On a change, refetch the query; don't patch state from the payload.

### Scheduling and texts (M2)

Scheduling happens in **polls in the app**. Linq (a hackathon sponsor) is an optional per-player text channel. Discord login is the only required identity.
- The DM calls `create_poll`, players write their own `poll_votes` rows, and the DM calls `confirm_poll`, which creates the `sessions` row. A Cron job sends reminders 24h and 1h before, tracked by `reminder_24h_sent_at` / `reminder_1h_sent_at`. Rescheduling clears those columns; there are no jobs to cancel.
- Players who opt in get each poll as a **native iMessage poll** (SMS gets a link). The `linq-webhook` Edge Function (deployed with `--no-verify-jwt`) verifies the HMAC signature, dedupes on event ID through `linq_events`, and maps `poll.vote.*` events to `poll_votes` with `source = TEXT`. iMessage polls have no "maybe", so MAYBE is app-only.
- **Texts are always one-to-one. Never create a Linq group chat**, because it would show every member's number to the group. Outgoing texts go through the `texts` queue, drained every minute by the `send-texts` Edge Function.

### Recording pipeline (worker, M3 / bot, M3.5)

The pipeline records one track per speaker, so speaker labels come for free. Turn diarization off in the transcription provider.
1. Craig tracks are uploaded to the `recordings` bucket and matched to members by normalised filename. From M3.5, the bot writes per-burst `.ogg` segments **to local disk** under `RECORDINGS_DIR`, each with its own `start_offset_ms`. Both create `audio_tracks` rows.
2. `start_processing()` puts one message per session on the `recordings` queue. The worker reads it with a visibility timeout and deletes it only when the session reaches `REVIEW`. Every step is idempotent, so a crash or a PC restart just causes a retry.
3. Transcription goes through the `TranscriptionProvider` adapter (hosted Whisper: `groq` by default, `cloudflare` as an alternative; there is no GPU for local Whisper), which takes a local file path.
4. Merge: shift each segment by its track's `start_offset_ms`, sort by `start_ms` with `user_id` as the tiebreak, join lines from the same speaker when the gap is under 1.5 s, and drop silence artefacts.
5. The recap LLM returns JSON validated against `RecapContent` (one retry on failure). It is saved as a `DRAFT` and goes to the DM for review.

**Picking the campaign:** several Books can link to one Discord server. `/session start [campaign]` uses the linked Book with the most recent session unless one is named, and the bot announces which campaign it's recording.

**Bot auto-end:** on `voiceStateUpdate`, when no humans are left in the recording channel, start an `AUTO_END_GRACE_MS` timer (2 minutes), and cancel it if anyone rejoins. When it fires: finish writing open segments, leave the channel, set `ended_reason = 'channel_empty'`, and call `start_processing()`. Sessions also end on `/session end`, after `MAX_SESSION_HOURS`, or on bot restart for any session still marked `RECORDING`.
