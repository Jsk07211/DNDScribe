# DNDScribe

**Turn your D&D sessions into a scrapbook your whole party can keep.**

DNDScribe is a campaign scrapbook and Discord bot for tabletop groups. It records your sessions with one track per player, writes an AI recap that labels every line with the right character, and gathers each player's notes into a Book for every campaign. Each player gets a personal Library of every adventure they've been part of.

> **Status:** early development. See the [roadmap](#roadmap) for what works today.

---

## Why DNDScribe?

Scheduling a campaign is hard, and keeping one going is harder. DNDScribe helps with both:

- **Less scheduling grind.** The bot reads your "when can everyone play?" chat and posts a clear list of times that work.
- **A record of every session.** Recordings become a transcript and a recap, so nobody has to be the note-taker.
- **Everyone's view of the story.** Each player adds their own notes to the session page.
- **Momentum.** "Last session X days ago", session streaks, and gentle nudges help keep the campaign alive.

---

## Features

### Library, Books, and Pages
- **Library:** your shelf of every campaign you've played or run, filtered by status (active, completed, on hiatus, abandoned) and by role.
- **Books:** one per campaign, with a cover, members, character names, and a timeline of sessions.
- **Pages:** session pages, lore pages (NPCs, places), and freeform pages, written in a simple rich-text editor.

### Session notes
1. Each member writes private notes for a session. They're saved automatically and only the author can see them.
2. Press **Add to session** to append them to the session page, labelled with your name and the time.
3. You can edit or delete your own notes, but not anyone else's. Notes can be marked **DM only**.

### AI session recaps
- **One track per speaker:** every transcript line is labelled with the right person (and their character name).
- The recap includes a TL;DR, key events, best quotes, NPCs, places, loot, open threads, and *what the AI thought* of the session.
- The DM reviews and edits each recap, and can add DM notes, before players see it.

### Discord bot
| Command | What it does |
|---|---|
| `/library link` | Link this server and channel to a Book |
| `/schedule summarize` | Summarize recent scheduling chatter |
| `/schedule poll` | Post a poll with candidate times |
| `/schedule confirm <when>` | Create a session and set reminders |
| `/character <name>` | Set your character name for this Book |
| `/consent on\|off` | Set your recording consent for this Book |
| `/session start` / `/session end` | Record voice chat *(coming in M3.5)* |
| `/recap` | Link to the latest recap |

### Coming later: the Quest Board
A public board where you can pitch your next campaign, get feedback and votes, and turn a pitch into a Book with everyone who wants to play.

---

## Recording and privacy

DNDScribe records people's voices, so consent comes first:

- **Nobody is recorded without opting in.** Audio from members who haven't given consent is deleted without being transcribed.
- **Raw audio is deleted automatically** after transcription (7 days by default).
- **DM-only content stays DM-only.** Unapproved recaps, transcripts, and DM-only notes are filtered out by the server, not just hidden in the app.
- Transcripts and recaps are made with third-party transcription and AI services. Your group should know this before recording.

Recording laws differ by place, and some require everyone's consent. Make sure everyone at your table agrees before you record.

---

## How recording works

```
Discord voice chat
   │  one audio track per speaker
   ▼
Upload (Craig export today, DNDScribe bot later)
   │  match tracks to Book members, drop non-consented tracks
   ▼
Transcribe each track ──► merge by timestamp ──► AI recap (draft)
                                                    │
                                     DM reviews, edits, approves
                                                    ▼
                                     Recap appears on the session page
```

For the MVP, groups record with [Craig](https://craig.chat), a Discord recording bot that saves one track per speaker, and upload the files to DNDScribe. Recording directly through the DNDScribe bot is planned for milestone M3.5.

---

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind, TipTap editor |
| API | Fastify, Zod, OpenAPI |
| Database | Postgres + Prisma |
| Jobs | Redis + BullMQ |
| Storage | S3-compatible (MinIO locally) |
| Discord bot | discord.js v14, @discordjs/voice |
| Audio | ffmpeg |
| AI | External transcription service + LLM API |
| Auth | Discord OAuth2 |

---

## Getting started

### Prerequisites
- Node.js 20+ and pnpm
- Docker (for Postgres, Redis, and MinIO)
- A Discord application with a bot token ([Discord Developer Portal](https://discord.com/developers/applications))
- API keys for your transcription service and LLM provider (only needed for recaps)

### Setup

```bash
git clone <repo-url> dndscribe
cd dndscribe
cp .env.example .env          # fill in Discord, storage, and AI keys
docker compose up -d          # Postgres, Redis, MinIO
pnpm install
pnpm db:migrate
pnpm db:seed                  # demo user, a Book, sessions, a sample transcript
pnpm dev                      # web on :3000, API on :4000, worker
pnpm dev:bot                  # bot (needs a test Discord server)
```

### Frontend-only (mock mode)

```bash
pnpm dev:web --mock
```

Serves sample data from `packages/shared/fixtures`, so the frontend can be built without the API running.

### Discord bot setup
In the Developer Portal, turn on these **privileged intents** for your bot: *Message Content* (for scheduling summaries). The bot also uses the *Guilds*, *Guild Voice States*, and *Guild Messages* intents.

---

## Repository layout

```
apps/
  web/       Next.js frontend
  api/       REST API + WebSocket
  bot/       Discord bot
  worker/    Transcription, transcript merge, and recap jobs
packages/
  shared/    Shared Zod schemas, types, and fixtures
  db/        Prisma schema and migrations
  prompts/   Versioned AI prompt templates
docs/        Project spec and implementation details
```

---

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Run web, API, and worker |
| `pnpm dev:bot` | Run the Discord bot |
| `pnpm dev:web --mock` | Frontend with sample data |
| `pnpm db:migrate` | Apply database migrations |
| `pnpm db:seed` | Load demo data |
| `pnpm gen:client` | Regenerate the frontend API client from OpenAPI |
| `pnpm test` | Unit and integration tests |
| `pnpm test:e2e` | Playwright end-to-end tests |

---

## Roadmap

- [ ] **M0 – Foundations:** Discord login, empty Library
- [ ] **M1 – Books and Pages:** create Books, write Pages, add notes to sessions
- [ ] **M2 – Scheduling bot:** scheduling summaries, session reminders
- [ ] **M3 – Recaps:** upload Craig recordings, transcripts with speaker names, AI recaps with DM review
- [ ] **M3.5 – Bot recording:** record voice chat directly with the DNDScribe bot
- [ ] **M4 – Polish and beta:** mobile layout, onboarding, real groups
- [ ] **Stretch – Quest Board:** public campaign pitches, feedback, and sign-ups

---

## Documentation

- [`PROJECT_SPEC.md`](./docs/PROJECT_SPEC.md) — what we're building and why, features, decisions log
- [`IMPLEMENTATION_DETAILS.md`](./docs/IMPLEMENTATION_DETAILS.md) — database schema, API payloads, recording pipeline, frontend structure

---

*DNDScribe is a fan-made tool and is not affiliated with Wizards of the Coast or Discord.*