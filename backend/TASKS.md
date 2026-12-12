# Backend tasks

A working checklist for the backend, in the order to tackle it. Do one task at a time: each has a **Done when** you can check before moving on. Design details live in `docs/IMPLEMENTATION_DETAILS.md` (referenced as §N); this file is only the plan.

All commands run from `backend/` unless noted.

---

## Done

- [x] Supabase CLI as a pinned dev dependency (`package.json`, Corepack + pnpm)
- [x] `supabase init` → `supabase/config.jsonc`, project ID `dndscribe`
- [x] Discord login configured locally (`supabase/.env`) and tested end to end
- [x] Discord app redirects for local and hosted
- [x] `backend/README.md` setup guide; `.gitignore` covers secrets and `node_modules`

---

## Before M0 — setup that isn't code

These can happen in parallel with M0. None of them block writing migrations.

- [x] **Hosted project: turn on Discord.** Dashboard → Authentication → Sign In / Providers → Discord, same client ID and secret as local.
      *Done when:* `https://<ref>.supabase.co/auth/v1/authorize?provider=discord` reaches the Discord approval screen.
- [x] **Link the CLI to the hosted project:** `pnpm supabase login`, then `pnpm supabase link --project-ref <ref>`.
      *Done when:* `pnpm supabase migration list` shows the remote column without errors.
- [x] **Discord app polish:** name "DNDScribe" and an icon (General Information); **Public Bot** off (Bot); optionally move the app into a Developer Team with Savannah.
- [x] **Hand off to Savannah:** she picks her stack and tells you her dev URL; send her the Discord client ID/secret privately; invite her to the Supabase organization; point her at `backend/README.md`.
- [ ] **Update the login redirect** once her dev URL is known. Steps are in the root `CLAUDE.md` under "Frontend setup", so Savannah's agent picks them up automatically.
- [x] **Decide where generated types go:** `packages/shared/src/database.types.ts` (the path the docs use). For now it's a plain folder, with no root pnpm workspace until something imports it as a package (worker in M3, or the frontend sooner). **Check in M1:** whether Edge Functions can import from outside `supabase/`; if not, copy shared files into `supabase/functions/_shared/`.

---

## M0 — Foundations

**Goal:** a user can log in with Discord and see an empty Library (or a demo Book). Tasks are in dependency order; each one is a migration (`pnpm supabase migration new <name>`) unless it says otherwise. Run `pnpm supabase db reset` after each to check it applies cleanly.

- [ ] **0.1 `profiles` + sign-up trigger** (§4 `User`, §2 Auth)
  - Table `public.profiles` (`id` = `auth.users.id`, `discord_id` unique, `username`, `avatar_url`, `texts_enabled`, `created_at`).
  - Trigger on `auth.users` insert copies Discord ID, username, and avatar from `raw_user_meta_data`. A second trigger on update keeps them in sync when the user's Discord profile changes.
  - Enable RLS. For now: a user can read and update their own row.
  - *Done when:* logging in through the local login link creates your `profiles` row (check in Studio).
  - Status: migration written and tested with simulated users (pgTAP); still needs one real Discord login to confirm the metadata keys.

- [x] **0.2 `books`, `book_members`, `invites` tables** (§4)
  - Enums `book_status`, `visibility`, `member_role`. Tables as in §4, with cascades and `created_by` set to null on user delete.
  - Enable RLS on all three with **no policies yet**, so they're closed by default.
  - *Done when:* `db reset` succeeds and the tables appear in Studio.

- [x] **0.3 `book_role(book_id)` helper** (§5)
  - `SECURITY DEFINER`, `STABLE`, returns the caller's `member_role` from `auth.uid()`, or null. Every policy from now on goes through it.

- [x] **0.4 RLS policies for books, members, profiles** (§5 table)
  - Books: members read; `UNLISTED`/`PUBLIC` readable by anyone with the ID; only DMs update.
  - Members: members of the same Book read each other; only DMs change roles; a user can update their own `character_name` and `recording_consent`.
  - Profiles: readable by people who share a Book with you.
  - Invites: **no client policies** (managed only through functions).

- [x] **0.5 `create_book()`** (§5 "Membership rules")
  - One transaction: insert the Book and make the caller its DM. Needed because RLS would otherwise hide a new Book from its own creator.
  - *Done when:* calling it as a logged-in user returns the Book, and it shows up in their Library query.

- [x] **0.6 Invites: `create_invite()`, `revoke_invite()`, `accept_invite()`** (§5 "Membership rules")
  - Random URL-safe code; role defaults to `PLAYER` and can never be `DM`.
  - `accept_invite` locks the row, rejects revoked/expired/used-up codes, adds the caller, increments `uses`, and is a no-op for existing members.

- [x] **0.7 Last-DM rule, `leave_book()`, `delete_book()`** (§5 "Membership rules")
  - Constraint trigger on `book_members`: reject any delete or role change that leaves a Book with no DM, with error hint `LAST_DM`.
  - `delete_book(book_id, confirm_title)`: DM only, title must match. (Deleting Storage objects comes in M1 with `ObjectStore`.)

- [ ] **0.8 `seed.sql`** (§1)
  - A couple of demo users, one demo Book with members, and a fixed demo invite code you can accept after logging in. Seeded users can't log in through Discord, so the invite is how *your* real account joins the demo Book.
  - *Done when:* `db reset` → log in → accept the demo invite → the Book appears in your Library.
  - Status: seed written and checked with a simulated user; still needs the real-login check.

- [x] **0.9 pgTAP tests** (§5, §12)
  - `supabase/tests/`: for each table and role, check what can and can't be read or written. Include: non-members see nothing in a private Book; players can't change roles; the last DM can't leave; invites can't grant DM; nobody can read `invites` directly.
  - Consider the community `supabase-test-helpers` (basejump) for creating test users and switching `auth.uid()`.
  - *Done when:* `pnpm supabase test db` passes.

- [x] **0.10 Generate types**
  - `mkdir -p ../packages/shared/src && pnpm supabase gen types typescript > ../packages/shared/src/database.types.ts`, and commit the file. Re-run after every migration.

- [ ] **0.11 Push to hosted:** `pnpm supabase db push`.
      *Done when:* logging in on the hosted project creates a profile, and Savannah can query her (empty) Library from her app. **M0 is done.**

---

## M1 — Books and Pages

**Goal:** a group can create a Book and each person can add notes to a session.

- [ ] Pages table + RLS (members read published pages; DMs and players create and edit lore/freeform)
- [ ] Sessions table + `create_session()` (assigns `session_number` with the Book locked) + RLS
- [ ] `note_drafts` (author-only RLS) and `contributions` (§8): `submit_draft()`, author edit/delete, `toggle_hidden()` (DM only), a trigger that sets `edited_at`, and one that stops non-DMs from changing `hidden_by_dm`
- [ ] Contribution visibility policy (`DM_ONLY`, `hidden_by_dm`) — the most important RLS in the app; test every case
- [ ] Account deletion: `author_id` nullable with `on delete set null`; `delete-account` Edge Function (blocks the last DM of any Book, relabels transcript lines later, deletes the auth user) (§5)
- [ ] `ObjectStore` interface + Supabase implementation (§14); private `images` bucket (migration); `sign-upload` and `sign-download` Edge Functions with `book_role()` checks
- [ ] `delete_book()` now also deletes the Book's files through `ObjectStore`
- [ ] Realtime: add `contributions`, `sessions`, `pages` to the realtime publication (§9)
- [ ] Extend `seed.sql` with pages, sessions, and contributions (including a `DM_ONLY` one and a hidden one)
- [ ] pgTAP tests for every row of the §5 permission table touched in M1
- [ ] `db push`, functions deploy, demo end to end with Savannah's app

---

## M2 — Scheduling and texts

**Before starting:** talk to Linq — get sponsor credits and an API key, a sending number, the webhook signing secret, and ask whether US SMS registration (10DLC) is needed or covered by their number.

- [ ] Enable `pgmq` and `pg_cron` (migration); create the `texts` queue
- [ ] Polls (§11): `schedule_polls`, `poll_options`, `poll_votes` + RLS; `create_poll()`, `confirm_poll()` (creates the Session); `poll_results` view; poll options can't change after creation (cancel and recreate)
- [ ] `book_secrets` table (DM-only) for the Discord channel webhook URL
- [ ] `private` schema + `user_phones`; `PHONE_ENCRYPTION_KEY`; Edge Functions `phone-start`, `phone-verify`, `phone-get` (masked), `phone-delete`
- [ ] `send-texts` Edge Function + a cron job every minute; iMessage poll vs SMS link
- [ ] `linq-webhook` Edge Function (`--no-verify-jwt`): signature check, `linq_events` dedupe, vote sync, "next" / "recap" / "STOP"
- [ ] Reminders: cron every 5 minutes using `reminder_24h_sent_at` / `reminder_1h_sent_at`
- [ ] `discord-post` Edge Function for channel webhooks
- [ ] Tests: vote rules, best-option ranking, confirm by DMs only, webhook signature + dedupe (recorded Linq payloads), phone never readable by clients

---

## M3 — Recaps from Craig recordings

**Before starting:** choose the LLM for recaps; get a Groq API key.

- [ ] `recordings` bucket; `audio_tracks`, `recording_consent`, `transcripts`, `ai_recaps`, `worker_heartbeats` tables + RLS (transcripts and draft recaps DM-only)
- [ ] `register_tracks()` (Craig filename matching) and `start_processing()` (drops non-consented tracks, queues the session); `recordings` queue
- [ ] `apps/worker` skeleton (TypeScript, Node) on the home PC: reads the queue, heartbeat every 30 s, starts on boot
- [ ] `TranscriptionProvider`: Groq adapter, ffmpeg chunking with overlap de-duplication (§6.3)
- [ ] Merge (§6.4) with unit tests for offsets, sorting, joining, tie-breaks
- [ ] Recap generation with a versioned prompt (`packages/prompts/recap/v1.md`), Zod validation + one retry (§7)
- [ ] `approve_recap()`, `regenerate_recap()`; "recap ready" notifications
- [ ] Retention: delete raw audio right after transcription
- [ ] Golden test: one consented 10-minute, 3-speaker Craig recording, run before each demo

---

## M3.5 — Bot recording

- [ ] **Spike first:** a throwaway discord.js bot that joins voice and saves per-user audio, to confirm voice receive (including Discord's DAVE encryption) works before building the rest
- [ ] `apps/bot` skeleton next to the worker; invite it to the test server with scopes `bot` + `applications.commands` and permissions View Channels, Send Messages, Embed Links, Connect, Pin Messages (or Manage Messages)
- [ ] `/library link` + `link_discord()`
- [ ] `/session start [campaign]`: picks the most recently active linked Book, announces it, creates an unscheduled session if none is scheduled (§6.5)
- [ ] Consent buttons; late joiners get a DM; withdrawing consent stops recording and deletes that person's segments; non-members are never recorded
- [ ] Capture to local disk (`RECORDINGS_DIR`), segments registered as `audio_tracks`
- [ ] Auto-end after 2 minutes with nobody in the channel; `/session end`; 6-hour limit; restart recovery
- [ ] Tests for the auto-end timer with fake timers

---

## M4 — Polish and beta

- [ ] Upgrade Supabase to Pro (no weekly pausing) before real groups rely on it
- [ ] Decide on S3: if storage costs justify it, add the `s3` `ObjectStore` implementation and switch (§14)
- [ ] Rate limits on invites, phone verification, and poll creation
- [ ] Error tracking for Edge Functions and the worker; backups check
- [ ] Terms of Service and Privacy Policy URLs in the Discord portal (covering recording, Linq, and AI disclosures)
- [ ] Fallback hosting plan if the home PC proves unreliable (AWS Lightsail)
