# PROJECT_SPEC.md — D&D Campaign Scrapbook ("The Library")

**Status:** Draft v0.4
**Last updated:** 2026-12-12
**Owners:** Jaz (Backend, scheduling, Discord bot), Savannah (Frontend)
**See also:** `IMPLEMENTATION_DETAILS.md` for schemas, API payloads, and the recording pipeline.

### Changes in v0.4
- The backend is **Supabase**: Postgres with row-level security, Discord login, Storage, Realtime, Edge Functions, Cron, and Queues. There's no separate API server.
- The worker and bot run on **Jaz's always-on home PC** (no GPU). Transcription goes to a hosted Whisper API (Groq or Cloudflare Workers AI, a few cents per session).
- All file access goes through one small storage interface with signed URLs, so files can move from Supabase Storage to S3 later by changing configuration.
- The Discord bot **ends the session on its own** when everyone has left the voice channel, and processing starts without an upload step.

### Changes in v0.3
- Scheduling moves out of Discord and into **polls in the app**. Players can opt in to texts through Linq: native iMessage polls, confirmations, reminders, and recap alerts. Phone numbers are optional and private.
- Groups can also get poll and reminder posts in a Discord channel through a channel webhook.
- The Discord bot is now only for voice recording (M3.5). Character names and recording consent are set in the app.
- No Redis or BullMQ. Background jobs start at M2 and use a Postgres-backed queue.
- Savannah chooses the frontend stack. *(v0.4: the contract is now the Supabase schema and its generated types, not an OpenAPI spec.)*

### Changes in v0.2
- Recording uses **one audio track per speaker**, so every transcript line is labelled with the right person.
- Phase 1 imports recordings from an existing Discord recording bot (Craig); Phase 2 adds capture in our own bot.
- Transcription goes through an external transcription service.
- Session notes: each person writes in a **private draft**, then **appends** it to the session page. No real-time co-editing for MVP.
- Page editor is MVP-level (basic rich text).
- Added a decisions log (now `DECISIONS_LOG.md`).

---

## 1. Overview

A scrapbooking app for tabletop RPG groups. Each campaign is a **Book**. Each session or moment in the campaign is a **Page**. Every user has a personal **Library**, a shelf of every Book they've been part of, so they can look back on the adventures they've had.

DNDScribe also works where the group already talks:

1. **Texts (iMessage/SMS, via Linq):** players who opt in get each scheduling poll as an iMessage poll they can vote on in Messages, plus reminders and recap alerts.
2. **Discord:** the group records voice sessions (with consent), and DNDScribe produces a "Here's what the AI thought of your session" recap. The DM can attach their own notes to it.

Recaps go straight into the campaign's Book as draft Pages that the group can edit.

### Why this exists

Two things kill campaigns: **scheduling** and **momentum**. Scheduling polls and reminders handle the scheduling grind. The Library and (later) the public Quest Board make campaigns visible, so the group stays invested and other people can follow along, react, and get inspired.

---

## 2. Goals and non-goals

### Goals (MVP)
- A personal Library showing every campaign a user has been in (active, finished, or abandoned).
- A Book per campaign, made of editable Pages using a note-taking style editor.
- Scheduling polls in the app, with optional texts (iMessage/SMS) for voting and reminders.
- Recording Discord voice sessions for AI recaps.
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

**A Book always has at least one DM.** The last DM can't leave, step down, or delete their account until they make someone else DM, or choose to **delete the campaign** instead. Deleting a campaign removes it from every member's Library.

---

## 4. Core concepts

- **Library:** a user's shelf. A filtered view of every Book they're a member of, grouped by status (Active / Completed / On Hiatus / Abandoned).
- **Book:** one campaign. Has a title, cover image, system (5e, PF2e, etc.), members, an optional Discord channel (for posts and recording), and an ordered list of Pages.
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
- Create a Book, invite members with an invite link, and optionally connect a Discord channel. DMs choose the role a link grants (Player by default), and can set an expiry and a maximum number of uses, or revoke the link.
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

### 5.3 Scheduling (MVP)
Scheduling happens in the app. Players can also vote and get reminders by text, through [Linq](https://linqapp.com) (an iMessage, RCS, and SMS API).
- **Polls:** the DM creates a poll with a few candidate times and an optional deadline. Each member marks yes, maybe, or no for each time. The poll shows the best time and who hasn't voted yet.
- **Confirming:** the DM picks a time, which creates a **Session**. Members hear about it in the app, by text, or in the Discord channel.
- **Texts (optional, per player):** a player can turn on "Text me about sessions" and verify their number. They get:
  - a native iMessage poll for each new scheduling poll (SMS players get a link instead). Votes sync with the app.
  - a confirmation when the DM picks a time
  - reminders 24h and 1h before the session
  - a text when the recap is ready
  - Replying "next" or "recap" gets an answer. Replying "STOP" turns texts off.
- **Discord channel (optional, per Book):** the DM pastes a Discord channel webhook URL, and the app posts new polls, confirmations, and reminders there. No bot needed.
- **Phone numbers are private.** Only the owner can see their number; DMs and other members can't. Texts are always one-to-one, never group texts, so numbers are never shared with the group.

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
4. The session ends when the DM runs `/session end`, **or automatically** when everyone has left the voice channel for 2 minutes. The bot leaves, and processing starts on its own. Nobody has to upload anything.

**Both phases share the same pipeline:**
1. Transcribe each speaker's track separately with the transcription service.
2. Shift each line's timestamps by its segment start, label it with the speaker's name (and character name, if set), and merge all lines in time order.
3. Generate the AI recap from the merged transcript and save it as a **draft**.
4. The DM gets an in-app notification, and a text if they've turned texts on: "Your recap is ready to review."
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
- Optional nudge (text or Discord channel) if no session has been scheduled in N days.

### 5.6 Quest Board (Stretch)
- Public board where users post **Quest Pitches**: title, hook, system, tone and content warnings, expected cadence, player count, and an optional cover image.
- Others can upvote, comment with feedback, and "raise a hand" to show interest in joining.
- The pitch author can turn a pitch into a Book with one click, inviting everyone who raised a hand.
- Public Books appear in a "Currently running" feed so people can follow ongoing campaigns.
- Moderation: report button, author can delete comments, rate limits on posting.

---

## 6. Architecture

```
 ┌──────────────┐  supabase-js   ┌────────────────────────────────────┐
 │  Web App     │◄──────────────►│  Supabase                          │
 │  (Savannah)  │   + Realtime   │  Postgres + RLS, Auth (Discord),   │
 └──────────────┘                │  Storage, Cron, Queues             │
                                 │  Edge Functions: Linq webhook,     │
 ┌────────────────┐   webhook    │  phone verify, send texts,         │
 │  Linq          │─────────────►│  Discord channel posts             │
 │  iMessage/SMS  │◄─────────────│                                    │
 │  1:1 texts     │    send      └─────────────────┬──────────────────┘
 └────────────────┘                                │ queue + results
                                 ┌─────────────────▼──────────────────┐
                                 │  Jaz's home PC (always on)         │
                                 │  worker: ffmpeg, merge, recap      │
                                 │  recap                             │
                                 │  Discord bot (M3.5): voice capture │
                                 └────────────────────────────────────┘
```

### Stack
| Layer | Choice | Notes |
|---|---|---|
| Frontend | Savannah's choice | Talks to Supabase with `supabase-js` and generated types. Needs a rich-text editor that saves JSON. The "scrapbook" look (paper textures, washi-tape headers) is hers to design |
| Backend | Supabase (free plan to start) | Postgres with row-level security (RLS) for permissions, Postgres functions for actions with side effects |
| Auth | Supabase Auth, Discord provider | One identity across the app and the bot |
| Server code | Supabase Edge Functions (Deno) | Linq webhook, phone verification, sending texts, Discord channel posts |
| Jobs | Supabase Cron + Queues (pgmq) | Reminders, poll texts, and the recording queue. No Redis |
| Storage | Supabase Storage (S3 later, if cheaper) | Images and Craig uploads. Accessed only through signed URLs from Edge Functions, so switching to S3 is a configuration change |
| Texts | Linq API (iMessage, RCS, SMS) | Optional per player: native iMessage polls, reminders, recap alerts. Webhooks for votes and replies |
| Recording worker | Node + ffmpeg on Jaz's always-on home PC | Edge Functions have short time limits, so long audio is processed here. Moves to AWS Lightsail ($5–12/mo) if home uptime becomes a problem |
| Transcription | Hosted Whisper large-v3-turbo: Groq (~$0.04/audio hour) or Cloudflare Workers AI (~$0.03/audio hour) | No GPU needed. Per-speaker tracks → speaker labels for free |
| Summarization | An LLM API | Prompt templates stored in the repo and versioned |
| Bot (M3.5) | discord.js + @discordjs/voice | Needs a long-running process, so it runs next to the worker, not in an Edge Function |

**Free plan limits to watch:** 500 MB database, 1 GB storage, 5 GB transfer, 500k Edge Function calls per month, and the project **pauses after a week without activity**. Fine for the hackathon; upgrade to Pro before real groups depend on it (M4).

---

## 7. Data model (first pass)

Full column definitions are in `IMPLEMENTATION_DETAILS.md`.

```
User            id, discord_id, username, avatar_url, texts_enabled, created_at
UserPhone       user_id, phone_encrypted, phone_hash, verified_at
                (private table: only server code can read it)
Book            id, title, description, cover_url, system, status,
                visibility, cadence, timezone, discord_webhook_url?,
                discord_guild_id?, discord_channel_id?, created_by, created_at
BookMember      book_id, user_id, role (dm|player|viewer),
                character_name?, recording_consent (bool), joined_at
Invite          code, book_id, role, created_by, expires_at?, max_uses?,
                uses, revoked_at?, created_at
Page            id, book_id, type (session|lore|freeform), title,
                content_json, order_index, session_id?, tags[],
                status (draft|published), created_by, updated_at
Session         id, book_id, scheduled_at, started_at, ended_at,
                session_number, status (scheduled|recording|uploaded|
                processing|review|done|cancelled|failed)
NoteDraft       id, session_id, author_id, content_json, updated_at
                (unique per session + author; only the author can read it)
Contribution    id, page_id, author_id? (null = Former member), content_json,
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
SchedulePoll    id, book_id, created_by, closes_at?, status (open|confirmed|
                cancelled), confirmed_option_id?, created_at
PollOption      id, poll_id, starts_at
PollVote        option_id, user_id, answer (yes|maybe|no), source (app|text)
PollText        poll_id, user_id, linq_chat_id, linq_poll_message_id
                (one iMessage poll sent to one player)

-- Stretch
QuestPitch      id, author_id, title, hook, system, tone, warnings[],
                player_count, cadence, cover_url, status, created_at
PitchVote       pitch_id, user_id, value
PitchComment    id, pitch_id, author_id, body
PitchInterest   pitch_id, user_id, note
Follow          user_id, book_id
```

---

## 8. API outline

With Supabase, most reads and simple writes below are direct table queries from `supabase-js`, and row-level security decides what each user can see. Actions with side effects (submitting a draft, confirming a poll, approving a recap, starting processing) are Postgres functions called with `rpc()`. Anything that talks to Linq or Discord is an Edge Function. The list below describes the operations, not literal REST routes.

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
  POST   /books/:id/invites        (DM: role, expiry, max uses → invite link)
  DELETE /invites/:code            (DM: revoke)
  POST   /invites/:code/accept
  POST   /books/:id/leave          (refused for the last DM)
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

Scheduling
  GET    /books/:id/polls
  POST   /books/:id/polls          (DM: candidate times → texts opted-in players)
  GET    /polls/:id                (options, votes, who hasn't voted)
  PUT    /polls/:id/votes          (my yes/maybe/no per option)
  POST   /polls/:id/confirm        (DM: creates a Session)

Texts (Linq)
  POST   /me/phone                 → texts a verification code
  POST   /me/phone/verify
  DELETE /me/phone
  PATCH  /me                       (textsEnabled)
  POST   /webhooks/linq            (poll votes, replies; signature checked)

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

**Real-time:** Supabase Realtime on the Book's tables (session status, votes, contributions, recaps). It applies the same row-level security, so each user only hears about rows they can see.

---

## 9. Text replies and Discord bot commands

### Texts (MVP, M2)
Players who turned on texts can reply to DNDScribe's number:

| Text | What it does |
|---|---|
| Vote in the iMessage poll | Same as voting in the app |
| "next" | Replies with the next session's date |
| "recap" | Links to the latest published recap |
| "STOP" | Turns texts off |

### Discord bot (M3.5)
Only needed to record voice chat directly. Character names and recording consent are set in the app.

| Command | Who | What |
|---|---|---|
| `/library link` | Server admin / DM | Link this server to a Book |
| `/session start [campaign]` | DM | Join voice, post consent prompt, start recording. Records for the server's most recently active campaign unless one is given |
| `/session end` | DM | Stop recording, start processing |
| `/session status` | Anyone | Show the processing state |

**Discord requirements:** *Guilds* and *Guild Voice States* intents. The bot no longer reads chat, so it doesn't need the privileged *Message Content* intent.

---

## 10. Privacy, consent, and safety

This matters more than usual because we record voices.

- **Explicit opt-in per session, per person.** No consent = no recording of that user. This is non-negotiable.
- A visible indicator while recording (bot status and a pinned message).
- **Phone numbers:** optional, encrypted at rest, and visible only to their owner, not to DMs or other members. Texts are one-to-one, never group texts, so numbers are never shared. Free-text replies are handled and not stored. Replying STOP turns texts off, and removing the number deletes it.
- For Craig imports (Phase 1), consent is a per-member setting in the Book (set in member settings). Tracks from members without consent are deleted on upload, never transcribed. The group should also agree out loud before Craig starts recording.
- Recording laws differ by place, and some require everyone's consent. Opt-in for all participants covers this; we should still have someone look over the wording before launch.
- Follow Discord's Developer Terms and Developer Policy on recording and on storing user data.
- Users can delete their own audio and request removal from transcripts.
- **Deleting an account** keeps the person's contributions in other people's Books, shown as **"Former member"**, and relabels their transcript lines the same way. Their drafts, votes, phone number, audio, and memberships are deleted. The last DM of a Book must hand over the role or delete the campaign first.
- DM notes and unapproved recaps are never returned to players (enforced by row-level security in the database, not just hidden in the UI).
- Audio is encrypted at rest and auto-deleted on a schedule. Bot recordings stay on the processing machine and are deleted after transcription.
- The transcript and recap are sent to third-party AI providers, and texts go through Linq. Say so in the consent prompt, the phone opt-in screen, and the privacy policy.

---

## 11. Ownership and split of work

### Jaz — Backend, bot, and pipeline
- Repo setup, CI, Supabase project, secrets
- Schema and migrations, seed data
- Supabase Auth with Discord
- Row-level security policies and Postgres functions (DM / player / viewer; DM-only data), with tests
- Edge Functions
- Scheduling polls API, and Discord channel webhook posts
- Linq texts: phone verification, iMessage polls and vote sync, confirmations, reminders, recap alerts
- Discord bot (M3.5): linking, consent flow, voice capture, ending the session automatically
- Craig track import: upload, matching tracks to members, consent check
- Cron + Queues (from M2): reminders, poll texts
- Recording worker on his machine (M3): per-track transcription, transcript merge, recap
- Drafts and contributions, including DM-only filtering in RLS
- Prompt templates for recaps
- Storage, retention, and deletion jobs
- Notifications (texts, Realtime)

### Savannah — Frontend
- Choosing the frontend stack (framework, editor, styling)
- App shell, routing, Discord login flow
- Design system and the "scrapbook" visual identity
- Library view (shelf, filters, stats)
- Book view: cover, table of contents, timeline, members
- Page editor (MVP feature set), autosave, image uploads, comments, reactions
- Session Page: private draft panel, "Add to session" button, contributions list with edit/delete for your own and a DM-only toggle
- Recording upload screen: upload Craig files, confirm which track belongs to which member
- Member settings: character name, recording consent
- Account settings: optional phone number, texts on/off
- Book settings: Discord channel webhook
- Recap review screen for DMs: diff between AI draft and edits, approve / regenerate, DM notes with reveal toggles
- Scheduling polls: create (DM), vote, live results, confirm (DM); session list; accountability widgets (streak, last/next session)
- Settings: Book visibility, retention, recap tone
- Stretch: Quest Board pages

### Shared
- Generated database types and `packages/shared`
- Schema reviews (any breaking change needs both to agree)
- Weekly demo of whatever is working end to end

---

## 12. Milestones

| # | Milestone | Backend (Jaz) | Frontend (Savannah) | Done when |
|---|---|---|---|---|
| M0 | Foundations | Supabase project, Discord login, first tables + RLS, seed data | Pick the stack, app shell, login, design tokens, base components | A user can log in with Discord and see an empty Library |
| M1 | Books and Pages | Books, members, invites, pages, drafts, contributions, image storage, RLS tests | Library, Book view, MVP editor, session Page with drafts + contributions | A group can create a Book and each person can add notes to a session |
| M2 | Scheduling | Polls, Cron + Queues, Linq phone verification, iMessage polls + vote webhook, reminders, Discord channel posts (Edge Functions) | Poll create/vote/results/confirm, phone opt-in, sessions list, next/last session widgets | A real group picks a session time, with at least one player voting from iMessage |
| M3 | Recaps from Craig tracks | Track upload + matching, local worker (transcription, merge, recap), recap review functions | Upload + track matching screen, recap review screen, notifications | A real Craig recording becomes an approved recap with correct speaker names |
| M3.5 | Bot recording | Discord bot next to the worker, consent buttons, auto-end when the channel empties, automatic processing | Recording status indicator | Same as M3, without Craig or any upload step |
| M4 | Polish and beta | Supabase Pro (no pausing), storage to S3 if cheaper, rate limits, error tracking, backups | Empty states, mobile layout, onboarding | One or two real groups use it for a month |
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
3. ~~Player-written recaps~~ — resolved: players add their notes as contributions (see `DECISIONS_LOG.md`).
4. ~~Real-time co-editing~~ — resolved: not in MVP (see `DECISIONS_LOG.md`).
5. **Spoilers:** do we need per-Page "hide from players" beyond DM-only contributions?
9. **Recap from contributions:** should the AI recap also read the players' contributions, or only the transcript?
10. **Long sessions:** do we split recaps for 4+ hour sessions into "part 1 / part 2"?
6. **Non-Discord groups:** support in-person groups (upload a phone recording) later?
7. **Data export:** let users download a Book as PDF / Markdown (a printed scrapbook could be a nice keepsake)?
8. **Quest Board moderation:** who moderates public content, and what are the community rules?
11. **SMS players:** players who aren't on iMessage get a link instead of a native poll. Is that good enough?
12. **Linq cost:** pricing per number and per message, sponsor credits, and who pays after the hackathon.
13. **Supabase plan:** the free plan pauses after a week without activity and has 1 GB of storage. When do we upgrade?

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
- **Poll:** a set of candidate session times that members vote on, in the app or from an iMessage poll
