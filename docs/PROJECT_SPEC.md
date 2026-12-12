# PROJECT_SPEC.md — D&D Campaign Scrapbook ("The Library")

**Status:** Draft v0.2
**Last updated:** 2026-12-12
**Owners:** Jaz (Backend + Discord bot), Savannah (Frontend)
**See also:** `IMPLEMENTATION_DETAILS.md` for schemas, API payloads, and the recording pipeline.

### Changes in v0.2
- Recording uses **one audio track per speaker**, so every transcript line is labelled with the right person.
- Phase 1 imports recordings from an existing Discord recording bot (Craig); Phase 2 adds capture in our own bot.
- Transcription goes through an external transcription service.
- Session notes: each person writes in a **private draft**, then **appends** it to the session page. No real-time co-editing for MVP.
- Page editor is MVP-level (basic rich text).
- Added a decisions log (section 16).

---

## 1. Overview

A scrapbooking app for tabletop RPG groups. Each campaign is a **Book**. Each session or moment in the campaign is a **Page**. Every user has a personal **Library**, a shelf of every Book they've been part of, so they can look back on the adventures they've had.

A companion **Discord bot** lives in the group's server and:

1. Reads the scheduling channel and posts summaries of when people can play.
2. Joins voice chat (with consent), records the session, and produces a "Here's what the AI thought of your session" recap. The DM can attach their own notes to it.

Recaps go straight into the campaign's Book as draft Pages that the group can edit.

### Why this exists

Two things kill campaigns: **scheduling** and **momentum**. The bot handles the scheduling grind. The Library and (later) the public Quest Board make campaigns visible, so the group stays invested and other people can follow along, react, and get inspired.

---

## 2. Goals and non-goals

### Goals (MVP)
- A personal Library showing every campaign a user has been in (active, finished, or abandoned).
- A Book per campaign, made of editable Pages using a note-taking style editor.
- A Discord bot that summarizes scheduling chatter and records voice sessions for AI recaps.
- AI session summaries that drop into the Book as draft Pages, with optional DM notes.
- Discord-based login so identities line up between the app and the server.

### Stretch goals
- **Quest Board:** a public board where users pitch future campaigns and get feedback, votes, and sign-ups.
- Following other groups' public Books for inspiration.
- Accountability features: session streaks, "days since last session", nudges.

### Non-goals (for now)
- A virtual tabletop (maps, dice, tokens). Use Foundry, Roll20, etc.
- Character sheet management (we may *link* to D&D Beyond later).
- Native mobile apps. A responsive web app is enough.

---

## 3. Users and roles

| Role | Scope | Can do |
|---|---|---|
| **User** | Global | Has a Library, joins Books, posts on the Quest Board (stretch) |
| **Dungeon Master (DM)** | Per Book | Owns the Book, manages members, writes DM notes, approves AI recaps, controls visibility |
| **Player** | Per Book | Reads and edits Pages, adds their own notes, reacts and comments |
| **Viewer** | Per Book | Read-only (for public or followed Books) |

A Book can have more than one DM (co-DMs). One user can be a DM in one Book and a Player in another.

---

## 4. Core concepts

- **Library:** a user's shelf. A filtered view of every Book they're a member of, grouped by status (Active / Completed / On Hiatus / Abandoned).
- **Book:** one campaign. Has a title, cover image, system (5e, PF2e, etc.), members, a linked Discord server and channel, and an ordered list of Pages.
- **Page:** one rich-text document inside a Book. Types:
  - `session`: tied to a play session; can hold an AI recap, DM notes, and player notes
  - `lore`: worldbuilding, NPCs, locations
  - `freeform`: anything else (art, memes, quotes)
- **Session:** a scheduled or completed play session. It links to its recording, transcript, AI summary, and Page.
- **Note Draft:** a user's private, in-progress notes for a session. Only the author can see it. Saved on the server so it survives browser clears and device switches.
- **Contribution:** a block of notes a user has appended to a session Page, labelled with their name and a timestamp. Session Pages are built from the AI recap plus contributions in time order.
- **Character name:** each Book member can set the character they play, so transcripts and recaps can say "Thorn" instead of a Discord username.
- **AI Recap:** the generated summary of a recorded session. Always starts as a **draft** the DM must approve before players see it (prevents spoilers and mistakes).
- **DM Notes:** private notes on a Session or Page. Hidden from players by default; the DM can reveal them per note.

---

## 5. Features

### 5.1 Library (MVP)
- Grid or shelf view of Books with cover art, title, role badge (DM/Player), status, and "last played" date.
- Filters: status, role, game system.
- Quick stats per Book: number of sessions, date started, members.

### 5.2 Books and Pages (MVP)
- Create a Book, invite members (by Discord username or invite link), link it to a Discord server and channel.
- **Page editor (MVP):** basic rich text (headings, bold/italic, lists, links, quotes, images). Saved by autosave or a Save button. Callouts, embeds, and real-time co-editing come later.
- **Session Pages are append-only:**
  1. Each member writes their own notes in a private **Note Draft** for the session.
  2. They press **"Add to session"**, which appends the draft as a **Contribution** to the session Page, with their name and timestamp.
  3. Authors can edit or delete *their own* contributions. Nobody can edit someone else's (the DM can hide any contribution for moderation).
  4. Contributions can be marked **DM only**. The API hides those from players.
  5. Layout of a session Page: AI recap (once approved) at the top, then contributions in the order they were added.
- Lore and freeform Pages use the normal editor. For MVP, the last save wins.
- **Table of contents / timeline:** Pages in order, with session Pages shown on a timeline by date.
- Page metadata: session number, in-game date (optional), tags (NPCs, locations, arcs).
- Comments and emoji reactions on Pages.
- Image uploads (maps, character art, screenshots).
- **Visibility per Book:** `private` (members only), `unlisted` (anyone with the link), `public` (shows up on the Quest Board / discovery, stretch).

### 5.3 Discord bot: scheduling summaries (MVP)
- The bot is added to a server and linked to a Book with `/library link`.
- In the configured scheduling channel, `/schedule summarize` (or a daily automatic run) reads recent messages, works out:
  - proposed dates and times
  - who said yes, no, or maybe
  - conflicts and the best candidate slot
- It then posts a short summary embed in the channel.
- `/schedule confirm <datetime>` creates a **Session** in the Book and posts a reminder schedule (24h and 1h before).
- Optional: `/schedule poll` posts a native Discord poll with candidate times.

### 5.4 Session recording and AI recap (MVP)

**Core approach: one track per speaker.** Discord gives a bot a separate audio stream for each person in voice chat, tagged with their Discord user ID. We keep those as separate tracks, transcribe each one with the transcription service, then merge all lines in time order. Every line is labelled with the right person, and crosstalk doesn't confuse speakers.

**Phase 1 (MVP): import from Craig**
1. The group records with Craig (an existing Discord recording bot), which saves one aligned track per speaker.
2. The DM uploads the files on the session's page in the app. The app matches each track to a Book member by Discord username; the DM confirms or fixes the matches.
3. Only tracks from members who have consented to recording are processed. Any other tracks are deleted without being transcribed.

**Phase 2: capture in our own bot**
1. DM runs `/session start` while in voice chat. The bot joins and posts a **consent notice** in the text channel.
2. Each participant must opt in (button: "OK to record me"). The bot only saves audio from users who opted in; everyone else's audio is dropped and never stored.
3. The bot writes each speaker's audio as timestamped segments, measured from the moment recording started, so tracks stay aligned.
4. DM runs `/session end`. The bot leaves and uploads the segments to storage.

**Both phases share the same pipeline:**
1. Transcribe each speaker's track separately with the transcription service.
2. Shift each line's timestamps by its segment start, label it with the speaker's name (and character name, if set), and merge all lines in time order.
3. Generate the AI recap from the merged transcript and save it as a **draft**.
4. The DM gets a Discord direct message and an in-app notification: "Your recap is ready to review."
5. The DM can edit the recap, add DM-only notes, and **publish** it. It then appears at the top of the session Page.

**Known limits:** people sharing one mic (two people on one computer, or an in-person table) are seen by Discord as one user and are labelled as one speaker.

**AI recap contents (default template):**
- TL;DR (2–3 sentences)
- Key events in order
- Notable quotes / funny moments
- NPCs met, places visited, loot found
- Open threads and cliffhangers
- "What the AI thought" — a short, playful take on the session (tone is configurable)

**Retention:** raw audio is deleted after the transcript is made (default 7 days, configurable per Book). Transcripts are kept unless the DM deletes them.

### 5.5 Accountability (MVP-lite)
- Book header shows "Last session: X days ago" and "Next session: [date]".
- Session streak counter (consecutive weeks or months with a session, depending on the Book's cadence setting).
- Optional bot nudge in the channel if no session has been scheduled in N days.

### 5.6 Quest Board (Stretch)
- Public board where users post **Quest Pitches**: title, hook, system, tone and content warnings, expected cadence, player count, and an optional cover image.
- Others can upvote, comment with feedback, and "raise a hand" to show interest in joining.
- The pitch author can turn a pitch into a Book with one click, inviting everyone who raised a hand.
- Public Books appear in a "Currently running" feed so people can follow ongoing campaigns.
- Moderation: report button, author can delete comments, rate limits on posting.

---

## 6. Architecture

```
          ┌──────────────┐        ┌──────────────────────┐
          │  Web App     │  REST  │  API Server          │
          │  (Savannah)  │◄──────►│  (Jaz)               │
          └──────────────┘  + WS  │  auth, books, pages  │
                                  └──────┬───────────────┘
                                         │
       ┌─────────────────┐     ┌─────────▼────────┐   ┌──────────────┐
       │  Discord Bot    │────►│  Postgres        │   │ Object Store │
       │  (Jaz)          │     └──────────────────┘   │ (audio, imgs)│
       │  text + voice   │──────────────────────────► └──────────────┘
       └────────┬────────┘
                │ enqueue
       ┌────────▼────────┐     ┌──────────────────────────────┐
       │  Job Queue      │────►│  Workers: transcribe,        │
       │  (Redis)        │     │  summarize, schedule-parse   │
       └─────────────────┘     └──────────────────────────────┘
```

### Proposed stack (open for discussion)
| Layer | Proposal | Notes |
|---|---|---|
| Frontend | Next.js (React) + TypeScript | |
| Editor | TipTap (ProseMirror) | Block editor, stores JSON; supports collaboration later via Yjs |
| Styling | Tailwind + a component library | "Scrapbook" look: paper textures, washi-tape headers |
| API | Node + TypeScript (Fastify or NestJS) | Shares types with the frontend and bot |
| Bot | discord.js + @discordjs/voice | Voice receive gives per-user Opus streams |
| DB | Postgres (+ Prisma or Drizzle) | |
| Queue | Redis + BullMQ | |
| Storage | S3-compatible (S3, R2, MinIO locally) | |
| Transcription | Whisper (hosted API or self-hosted) | Per-speaker tracks → speaker labels for free |
| Summarization | An LLM API | Prompt templates stored in the repo and versioned |
| Auth | Discord OAuth2 | One identity across app and bot |
| Hosting | Frontend: Vercel/Netlify. API, bot, and workers: Fly.io/Railway/a VPS | The bot needs a long-running process |

**Monorepo suggestion:** `apps/web`, `apps/api`, `apps/bot`, `apps/worker`, `packages/shared` (types, API client, validation schemas).

---

## 7. Data model (first pass)

Full column definitions are in `IMPLEMENTATION_DETAILS.md`.

```
User            id, discord_id, username, avatar_url, created_at
Book            id, title, description, cover_url, system, status,
                visibility, cadence, discord_guild_id, discord_channel_id,
                schedule_channel_id, created_by, created_at
BookMember      book_id, user_id, role (dm|player|viewer),
                character_name?, recording_consent (bool), joined_at
Page            id, book_id, type (session|lore|freeform), title,
                content_json, order_index, session_id?, tags[],
                status (draft|published), created_by, updated_at
Session         id, book_id, scheduled_at, started_at, ended_at,
                session_number, status (scheduled|recording|uploaded|
                processing|review|done|cancelled|failed)
NoteDraft       id, session_id, author_id, content_json, updated_at
                (unique per session + author; only the author can read it)
Contribution    id, page_id, author_id, content_json,
                visibility (all|dm_only), hidden_by_dm (bool),
                created_at, edited_at?
RecordingConsent session_id, user_id, consented_at
AudioTrack      id, session_id, user_id, source (craig|bot),
                storage_key, start_offset_ms, duration_ms, delete_after
Transcript      id, session_id, lines_json (user_id, speaker_label,
                start_ms, end_ms, text)
AIRecap         id, session_id, page_id, model, prompt_version,
                content_json, status (draft|approved|rejected)
DMNote          id, session_id?, page_id?, author_id, content_json,
                revealed (bool)
Comment         id, page_id, author_id, body, created_at
Reaction        page_id, user_id, emoji
ScheduleSummary id, book_id, message_range, candidates_json, posted_at

-- Stretch
QuestPitch      id, author_id, title, hook, system, tone, warnings[],
                player_count, cadence, cover_url, status, created_at
PitchVote       pitch_id, user_id, value
PitchComment    id, pitch_id, author_id, body
PitchInterest   pitch_id, user_id, note
Follow          user_id, book_id
```

---

## 8. API outline (REST, v1)

All routes are under `/api/v1`. Auth is a session cookie from Discord OAuth. Jaz publishes an **OpenAPI spec** so Savannah can generate a typed client and build against a mock server before endpoints are live.

```
Auth
  GET  /auth/discord            → redirect to Discord
  GET  /auth/discord/callback
  POST /auth/logout
  GET  /me

Library
  GET  /me/library?status=&role=

Books
  POST   /books
  GET    /books/:id
  PATCH  /books/:id
  DELETE /books/:id
  POST   /books/:id/invites        → invite link
  POST   /invites/:code/accept
  GET    /books/:id/members
  PATCH  /books/:id/members/:userId   (change role)
  DELETE /books/:id/members/:userId

Pages
  GET    /books/:id/pages
  POST   /books/:id/pages
  GET    /pages/:id
  PATCH  /pages/:id                (content, title, order, status)
  DELETE /pages/:id
  POST   /pages/:id/comments
  POST   /pages/:id/reactions

Sessions & recaps
  GET    /books/:id/sessions
  POST   /books/:id/sessions
  GET    /sessions/:id             (includes recap status)
  POST   /sessions/:id/tracks      (Phase 1: register uploaded Craig tracks)
  POST   /sessions/:id/process     (start transcription + recap)
  GET    /sessions/:id/transcript  (DM only by default)

Session notes (drafts + contributions)
  GET    /sessions/:id/draft       (my private draft)
  PUT    /sessions/:id/draft
  POST   /sessions/:id/draft/submit   → appends a Contribution
  GET    /sessions/:id/page        (recap + contributions, filtered by role)
  PATCH  /contributions/:id        (author only)
  DELETE /contributions/:id        (author only)
  POST   /contributions/:id/hide   (DM only)
  POST   /sessions/:id/recap/approve
  POST   /sessions/:id/recap/regenerate
  POST   /sessions/:id/dm-notes
  PATCH  /dm-notes/:id             (edit / reveal)

Uploads
  POST   /uploads/sign             → presigned URL for images

Stretch: Quest Board
  GET    /quests?sort=hot|new
  POST   /quests
  GET    /quests/:id
  POST   /quests/:id/vote
  POST   /quests/:id/comments
  POST   /quests/:id/interest
  POST   /quests/:id/convert       → creates a Book
```

**Real-time:** a WebSocket or SSE channel per Book for "recap ready", new comments, and session status changes.

---

## 9. Discord bot commands

| Command | Who | What |
|---|---|---|
| `/library link` | Server admin / DM | Link this server and channel to a Book |
| `/schedule summarize` | Anyone | Summarize recent scheduling chatter |
| `/schedule poll` | DM | Post a poll with candidate times |
| `/schedule confirm <when>` | DM | Create a Session and set reminders |
| `/session start` | DM | (Phase 2) Join voice, post consent prompt, start recording |
| `/session end` | DM | (Phase 2) Stop recording, start processing |
| `/character <name>` | Anyone | Set your character name for this Book |
| `/consent on\|off` | Anyone | Set your default recording consent for this Book |
| `/session status` | Anyone | Show the processing state |
| `/recap` | Anyone | Link to the latest published recap |

**Discord requirements:** privileged *Message Content* intent (for reading scheduling chat) and *Guild Voice States*. Once the bot is in 100+ servers, privileged intents need Discord's approval, so plan for that if it grows.

---

## 10. Privacy, consent, and safety

This matters more than usual because we record voices.

- **Explicit opt-in per session, per person.** No consent = no recording of that user. This is non-negotiable.
- A visible indicator while recording (bot status and a pinned message).
- For Craig imports (Phase 1), consent is a per-member setting in the Book (`/consent on` or member settings). Tracks from members without consent are deleted on upload, never transcribed. The group should also agree out loud before Craig starts recording.
- Recording laws differ by place, and some require everyone's consent. Opt-in for all participants covers this; we should still have someone look over the wording before launch.
- Follow Discord's Developer Terms and Developer Policy on recording and on storing user data.
- Users can delete their own audio and request removal from transcripts.
- DM notes and unapproved recaps are never returned to players by the API (enforced server-side, not just hidden in the UI).
- Audio is encrypted at rest and auto-deleted on a schedule.
- The transcript and recap are sent to third-party AI providers. Say so in the consent prompt and privacy policy.

---

## 11. Ownership and split of work

### Jaz — Backend, bot, and pipeline
- Repo setup, CI, environments, secrets
- Postgres schema and migrations
- Discord OAuth and session auth
- REST API + OpenAPI spec + mock server
- Permission model (DM / player / viewer; DM-only data)
- Discord bot: linking, scheduling commands, consent flow; Phase 2 voice capture
- Craig track import: upload, matching tracks to members, consent check
- Job queue + workers: per-track transcription, transcript merge, recap, schedule parsing
- Drafts and contributions APIs, including DM-only filtering on the server
- Prompt templates for recaps and scheduling summaries
- Storage, retention, and deletion jobs
- Notifications (Discord DMs, WebSocket events)

### Savannah — Frontend
- App shell, routing, Discord login flow
- Design system and the "scrapbook" visual identity
- Library view (shelf, filters, stats)
- Book view: cover, table of contents, timeline, members
- Page editor (TipTap, MVP feature set), autosave, image uploads, comments, reactions
- Session Page: private draft panel, "Add to session" button, contributions list with edit/delete for your own and a DM-only toggle
- Recording upload screen: upload Craig files, confirm which track belongs to which member
- Member settings: character name, recording consent
- Recap review screen for DMs: diff between AI draft and edits, approve / regenerate, DM notes with reveal toggles
- Session list, schedule view, accountability widgets (streak, last/next session)
- Settings: Book visibility, retention, recap tone
- Stretch: Quest Board pages

### Shared
- `packages/shared` types and validation schemas
- API contract reviews (any breaking change needs both to agree)
- Weekly demo of whatever is working end to end

---

## 12. Milestones

| # | Milestone | Backend (Jaz) | Frontend (Savannah) | Done when |
|---|---|---|---|---|
| M0 | Foundations | Monorepo, DB, Discord OAuth, OpenAPI skeleton, mock server | App shell, login, design tokens, base components | A user can log in with Discord and see an empty Library |
| M1 | Books and Pages | Books, members, invites, pages, drafts, contributions, uploads APIs | Library, Book view, MVP editor, session Page with drafts + contributions | A group can create a Book and each person can add notes to a session |
| M2 | Scheduling bot | Bot linking, `/schedule *`, Sessions API, reminders | Sessions list, next/last session widgets | Bot posts a useful scheduling summary in a real server |
| M3 | Recaps from Craig tracks | Track import, per-track transcription, merge, recap worker, recap APIs | Upload + track matching screen, recap review screen, notifications | A real Craig recording becomes an approved recap with correct speaker names |
| M3.5 | Bot recording | Voice capture in our bot, consent buttons, segment upload | Recording status indicator | Same as M3, without Craig |
| M4 | Polish and beta | Retention jobs, rate limits, error tracking, backups | Empty states, mobile layout, onboarding | One or two real groups use it for a month |
| S1 | Quest Board (stretch) | Quests APIs, votes, moderation | Board, pitch page, convert-to-Book flow | People can pitch, vote, and start a Book from a pitch |

---

## 13. Success metrics

- Groups that run 4+ sessions in their first 2 months of using the app
- % of recorded sessions whose recap gets approved (quality signal)
- Average days between sessions per Book (should go down over time)
- Weekly active users editing or reacting to Pages
- Stretch: pitches that turn into Books

---

## 14. Open questions

1. **Hosting budget:** who pays for transcription and LLM calls? Do we cap minutes per Book per month?
2. **Recap tone:** one default, or let each group pick (serious chronicle / bard's tale / roast)?
3. ~~Player-written recaps~~ — resolved: players add their notes as contributions (see 16).
4. ~~Real-time co-editing~~ — resolved: not in MVP (see 16).
5. **Spoilers:** do we need per-Page "hide from players" beyond DM-only contributions?
9. **Recap from contributions:** should the AI recap also read the players' contributions, or only the transcript?
10. **Long sessions:** do we split recaps for 4+ hour sessions into "part 1 / part 2"?
6. **Non-Discord groups:** support in-person groups (upload a phone recording) later?
7. **Data export:** let users download a Book as PDF / Markdown (a printed scrapbook could be a nice keepsake)?
8. **Quest Board moderation:** who moderates public content, and what are the community rules?

---

## 15. Glossary

- **Book:** a campaign
- **Page:** a document inside a Book
- **Library:** a user's collection of Books
- **Session:** one play meeting
- **Recap:** the AI-generated summary of a session
- **Quest Board:** public list of campaign pitches (stretch)
- **Contribution:** a block of notes appended to a session Page
- **Note Draft:** a user's private notes before they're appended
- **Track:** one speaker's audio from a session

---

## 16. Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-12 | Record one audio track per speaker | Discord provides per-user streams, so lines are labelled correctly and crosstalk isn't a problem. Mixed audio would only give "Speaker 1 / Speaker 2". |
| 2026-12-12 | Use an external transcription service | Avoid running speech-to-text ourselves |
| 2026-12-12 | MVP imports Craig recordings; our own bot capture is Phase 2 | Bot voice capture is the riskiest piece; Craig already produces aligned per-speaker tracks |
| 2026-12-12 | Session Pages are append-only, built from private drafts | Removes edit conflicts without real-time co-editing |
| 2026-12-12 | Drafts are stored on the server, private to the author | Browser-only storage is lost on clears and device switches. *Default — revisit if the team prefers offline-first.* |
| 2026-12-12 | Authors can edit and delete their own contributions; DM can hide any | Typos happen; nobody can change someone else's words. *Default — can switch to strict append-only.* |
| 2026-12-12 | Contributions can be marked DM only | Keeps the DM's secrets off player screens; enforced in the API |
