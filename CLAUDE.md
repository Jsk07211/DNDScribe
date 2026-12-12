# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current state

The repo has no code yet. It holds only `README.md` and the design docs in `docs/`. The layout, commands and stack below are the **planned** design from those docs. Items marked **[proposal]** in `docs/IMPLEMENTATION_DETAILS.md` can still change. If you build something differently, update the docs so they still match the code.

- `docs/PROJECT_SPEC.md`: what and why. Features, roles, milestones (M0–M4, M3.5, stretch S1), open questions, and a **decisions log (§16)**. Add an entry to the log when you make a design decision.
- `docs/IMPLEMENTATION_DETAILS.md`: how. Prisma schema, permission matrix, recording pipeline, API conventions, frontend routes, and the testing plan.

Ownership: Jaz owns the backend, bot and workers. Savannah owns the frontend (`apps/web`). Changes to `packages/shared` need a review from both.

## Planned commands (pnpm monorepo)

```bash
cp .env.example .env
docker compose up -d     # postgres:5432, redis:6379, minio:9000
pnpm install
pnpm db:migrate          # prisma migrate dev
pnpm db:seed             # demo user, 1 Book, 3 sessions, sample transcript
pnpm dev                 # web :3000, api :4000, worker (the bot is not included)
pnpm dev:bot             # Discord bot; needs a test server and a bot token
pnpm dev:web --mock      # frontend served from packages/shared/fixtures
pnpm gen:client          # regenerate the typed frontend client from /api/v1/openapi.json
pnpm test                # Vitest unit + integration
pnpm test:e2e            # Playwright
```

## Architecture

`apps/web` (Next.js App Router, TipTap, TanStack Query), `apps/api` (Fastify + `fastify-type-provider-zod`, REST + WebSocket), `apps/bot` (discord.js v14 + @discordjs/voice), and `apps/worker` (BullMQ jobs) share `packages/shared` (Zod schemas, types, fixtures), `packages/db` (Prisma), and `packages/prompts` (versioned LLM prompts). Postgres, Redis and S3-compatible storage (MinIO locally) back them.

### Invariants that span packages

- **Zod schemas in `packages/shared` are the only source of request and response shapes.** The API validates against them, OpenAPI is generated from them, and the frontend uses the inferred types or the generated client. Fixtures must pass the same schemas.
- **Permissions are enforced on the server.** One helper, `getMembership(userId, bookId) → { role } | null` (roles: DM / PLAYER / VIEWER), makes every access decision. Before building a response, the server must remove: `DM_ONLY` contributions (except the requester's own), `hiddenByDm` contributions (except for DMs), unapproved recaps, and transcripts for non-DMs. The server computes `canEdit` and `viewerRole`, so the frontend never repeats permission logic. Test each row of the permission matrix in IMPLEMENTATION_DETAILS §5 for each role.
- **Consent is non-negotiable.** Audio from members without `recordingConsent` is deleted at `/process` and never transcribed. In bot capture (Phase 2), the bot never subscribes to a user's audio until that user clicks the consent button. Raw audio is deleted after `AUDIO_RETENTION_DAYS`.
- **Session Pages are append-only.** Each user writes a private server-side `NoteDraft` (one per session and author). `draft/submit` copies it into a `Contribution` and clears the draft. Authors can edit or delete only their own contributions, and DMs can hide any of them. Lore and freeform pages use last-write-wins.
- **Prompts are immutable once published.** Add `packages/prompts/recap/vN.md` as a new file instead of editing an old version. Every `AIRecap` row stores its `promptVersion`.

### Recording pipeline (worker)

The pipeline records one track per speaker, so speaker labels come for free. Turn diarization off in the transcription provider.

1. Phase 1: the DM uploads Craig tracks, each matched to a member by normalised filename. Phase 2: the bot uploads per-burst `.ogg` segments with a `startOffsetMs` each. Both phases create `AudioTrack` rows.
2. A BullMQ **flow** runs `transcribe-track` × N as children of `merge-transcript`, which is a child of `generate-recap`. A parent runs only after all its children succeed.
3. Transcription goes through the `TranscriptionProvider` adapter interface, so the provider can be swapped. Long audio is chunked with ffmpeg and overlaps are de-duplicated.
4. Merge: shift each segment by its track's `startOffsetMs`, sort by `startMs` with `userId` as the tiebreak (deterministic order), join lines from the same speaker when the gap is under 1.5 s, and drop silence artefacts.
5. The recap LLM returns JSON validated against `RecapContent` (one retry on failure). It is saved as a `DRAFT`, `Session.status` becomes `REVIEW`, and the DM is notified. The DM approves (optionally with `editedJson`) or regenerates.

### API conventions

Routes live under `/api/v1`. Auth uses a Discord OAuth session cookie. IDs are cuids, and dates are ISO 8601 UTC. Lists are cursor-paginated (`{ items, nextCursor }`). Errors look like `{ error: { code, message } }`, with codes `UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | VALIDATION | CONFLICT | RATE_LIMITED | INTERNAL`. WebSocket events (`session.status`, `recap.ready`, `contribution.*`) only tell the frontend to invalidate TanStack Query keys. The frontend then refetches instead of patching state from the event payload.
