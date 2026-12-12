# DNDScribe

**Turn your D&D sessions into a scrapbook your whole party can keep.**

DNDScribe is a campaign scrapbook for tabletop groups. It helps your group pick session times (vote in the app or straight from iMessage), records your Discord sessions with one track per player, writes an AI recap that labels every line with the right character, and gathers each player's notes into a Book for every campaign. Each player gets a personal Library of every adventure they've been part of.

> **Status:** early development. See the [roadmap](#roadmap) for what works today.

---

## Why DNDScribe?

Scheduling a campaign is hard, and keeping one going is harder. DNDScribe helps with both:

- **Less scheduling grind.** The DM proposes a few times, everyone votes in the app or from an iMessage poll, and reminders go out automatically.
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

### Scheduling
- The DM proposes a few times, and everyone marks yes, maybe, or no. The poll shows the best time and who hasn't voted.
- **Texts (optional):** turn on texts to get each poll as an iMessage poll you can vote on right in Messages (SMS gets a link), plus reminders 24 hours and 1 hour before each session and a text when the recap is ready. Powered by [Linq](https://linqapp.com).
- **Discord channel (optional):** polls and reminders can also be posted to your group's Discord channel.
- **Your phone number is private.** Only you can see it, and texts are always one-to-one, never group texts.

### Discord bot *(coming in M3.5)*
| Command | What it does |
|---|---|
| `/library link` | Link this server to a Book |
| `/session start [campaign]` / `/session end` | Record voice chat. Uses this server's most recently active campaign unless you name one |
| `/session status` | Show the processing state |

### Coming later: the Quest Board
A public board where you can pitch your next campaign, get feedback and votes, and turn a pitch into a Book with everyone who wants to play.

---

## Recording and privacy

DNDScribe records people's voices, so consent comes first:

- **Nobody is recorded without opting in.** Audio from members who haven't given consent is deleted without being transcribed.
- **Raw audio is deleted automatically** after transcription.
- **DM-only content stays DM-only.** Unapproved recaps, transcripts, and DM-only notes are blocked by the database's security rules, not just hidden in the app.
- **Phone numbers are optional and private.** Only you can see yours. It's encrypted, used only to text you, and deleted when you remove it.
- Texts are sent through Linq, and transcripts and recaps are made with third-party transcription and AI services. Your group should know this before recording.

Recording laws differ by place, and some require everyone's consent. Make sure everyone at your table agrees before you record.

---

## How recording works

```
Discord voice chat
   │  one audio track per speaker
   ▼
Craig export, uploaded by the DM   ─or─   DNDScribe bot (M3.5): ends on its own
   │  match tracks to Book members,          when everyone leaves the channel,
   │  drop non-consented tracks              no upload needed
   ▼
Transcribe each track ──► merge by timestamp ──► AI recap (draft)
                                                    │
                                     DM reviews, edits, approves
                                                    ▼
                                     Recap appears on the session page
```

For the MVP, groups record with [Craig](https://craig.chat), a Discord recording bot that saves one track per speaker, and upload the files to DNDScribe. Recording directly through the DNDScribe bot is planned for milestone M3.5. The bot ends the session by itself once everyone has left the voice channel (after a 2-minute grace period), and processing starts automatically. The DM only has to review the recap.

---

## Tech stack

| Part | Technology |
|---|---|
| Frontend | To be decided |
| Backend | [Supabase](https://supabase.com): Postgres with row-level security, Auth, Storage, Realtime, Edge Functions, Cron, Queues |
| Auth | Supabase Auth with Discord login |
| File storage | Supabase Storage (may move to S3 later) |
| Texts | Linq (iMessage, RCS, SMS) |
| Recording worker | Node + ffmpeg, on an always-on home PC |
| Discord bot | discord.js v14, @discordjs/voice (M3.5) |
| AI | Hosted Whisper (Groq or Cloudflare Workers AI) + LLM API |

---

## Getting started

### Prerequisites
- Node.js 20+ (pnpm comes through Corepack)
- Docker Desktop (the Supabase CLI is installed by `pnpm install` in `backend/`)
- A Discord application for login ([Discord Developer Portal](https://discord.com/developers/applications)); a bot token is only needed from M3.5
- A Linq API key and a tunnel such as ngrok (for texts, from M2)
- An LLM API key and a Groq or Cloudflare Workers AI key for transcription (for recaps, from M3)

### Setup

```bash
git clone <repo-url> dndscribe
cd dndscribe
cd backend
corepack enable && pnpm install
pnpm supabase start           # local Postgres, Auth, Storage, Realtime, Studio
pnpm supabase db reset        # apply migrations and load demo data
pnpm supabase functions serve # Edge Functions (Linq webhook, texts)
```

See [`backend/README.md`](./backend/README.md) for the full setup, including Discord login and connecting the hosted project. The recording worker (M3) and Discord bot (M3.5) will run from the repo root with `pnpm --filter worker dev` and `pnpm --filter bot dev`.

The local stack comes with demo data (a user, a Book, sessions, a poll, and a sample transcript), so the frontend can be built against real data from day one.

### Linq setup
Create a Linq API key, and point its webhook at the `linq-webhook` Edge Function. Locally, expose Supabase with a tunnel such as `ngrok http 54321`.

### Recording worker
The worker and bot run on an always-on home PC. Set it to never sleep, and start both on boot. Recaps only process while it's on. It needs the Supabase service-role key in a local `.env`, which must never be committed.

### Discord bot setup (M3.5)
The bot only needs the *Guilds* and *Guild Voice States* intents. It doesn't read chat, so no privileged intents are required.

---

## Repository layout

```
backend/
  supabase/
    migrations/  Tables, row-level security policies, Postgres functions, cron jobs
    functions/   Edge Functions: Linq webhook, phone verification, texts, Discord posts
    tests/       Database tests (pgTAP)
    seed.sql     Demo data
apps/
  web/         Frontend (stack to be decided)
  worker/      Recording worker: transcription, merge, recap
  bot/         Discord bot for voice recording (M3.5)
packages/
  shared/      Generated database types, shared schemas
  prompts/     Versioned AI prompt templates
docs/          Project spec and implementation details
```

---

## Scripts

| Command | What it does |
|---|---|
Supabase commands run from `backend/`:

| Command | What it does |
|---|---|
| `pnpm supabase start` / `stop` | Start or stop the local Supabase stack |
| `pnpm supabase db reset` | Reapply migrations and demo data |
| `pnpm supabase functions serve` | Run Edge Functions locally |
| `pnpm supabase gen types typescript` | Regenerate database types |
| `pnpm supabase test db` | Run the database permission tests |

From the repo root:

| Command | What it does |
|---|---|
| `pnpm --filter worker dev` | Run the recording worker |
| `pnpm --filter bot dev` | Run the Discord bot (M3.5) |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Playwright end-to-end tests |

---

## Roadmap

- [ ] **M0 – Foundations:** Discord login, empty Library
- [ ] **M1 – Books and Pages:** create Books, write Pages, add notes to sessions
- [ ] **M2 – Scheduling:** polls in the app and in iMessage, confirmations, and reminders by text
- [ ] **M3 – Recaps:** upload Craig recordings, transcripts with speaker names, AI recaps with DM review
- [ ] **M3.5 – Bot recording:** record voice chat directly with the DNDScribe bot; it ends on its own when everyone leaves
- [ ] **M4 – Polish and beta:** always-on hosting, mobile layout, onboarding, real groups
- [ ] **Stretch – Quest Board:** public campaign pitches, feedback, and sign-ups

---

## Documentation

- [`PROJECT_SPEC.md`](./docs/PROJECT_SPEC.md) — what we're building and why, features, milestones, open questions
- [`IMPLEMENTATION_DETAILS.md`](./docs/IMPLEMENTATION_DETAILS.md) — database schema, permissions, recording pipeline, texts, frontend structure

---

*DNDScribe is a fan-made tool and is not affiliated with Wizards of the Coast, Discord, Apple, or Linq.*