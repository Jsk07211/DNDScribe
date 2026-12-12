# IMPLEMENTATION_DETAILS.md — D&D Campaign Scrapbook

**Status:** Draft v0.1
**Last updated:** 2026-12-12
**Companion to:** `PROJECT_SPEC.md` (the *what* and *why*). This doc is the *how*.
**Owners:** Jaz (backend, bot, workers), Savannah (frontend)

Anything marked **[proposal]** is a suggested choice. Change it if the team prefers something else, then update this doc.

---

## 1. Repository layout

Monorepo with pnpm workspaces **[proposal]**:

```
/
├── apps/
│   ├── web/        # Next.js frontend                         (Savannah)
│   ├── api/        # Fastify REST API + WebSocket             (Jaz)
│   ├── bot/        # discord.js bot                           (Jaz)
│   └── worker/     # BullMQ workers: transcribe, merge, recap (Jaz)
├── packages/
│   ├── shared/     # Zod schemas + TS types used by everyone  (both)
│   ├── db/         # Prisma schema, migrations, client        (Jaz)
│   └── prompts/    # Versioned LLM prompt templates           (Jaz)
├── docs/
│   ├── PROJECT_SPEC.md
│   └── IMPLEMENTATION_DETAILS.md
└── docker-compose.yml   # postgres, redis, minio for local dev
```

**Rule:** request and response shapes live only in `packages/shared` as Zod schemas. The API validates against them, and the frontend imports the inferred types. A change to `packages/shared` needs a review from both Jaz and Savannah.

---

## 2. Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript everywhere | Shared types across web, api, bot, worker |
| Frontend | Next.js (App Router), React | |
| Editor | TipTap, StarterKit + Image + Link | Stores ProseMirror JSON |
| Data fetching | TanStack Query | Typed client generated from OpenAPI |
| Styling | Tailwind CSS | |
| API | Fastify + `fastify-type-provider-zod` | OpenAPI generated from Zod schemas |
| DB | Postgres 16 + Prisma | |
| Queue | Redis + BullMQ | |
| Object storage | S3-compatible (MinIO locally, R2/S3 in prod) | Presigned uploads |
| Bot | discord.js v14 + @discordjs/voice + prism-media | Voice receive for Phase 2 |
| Audio tooling | ffmpeg (in the worker image) | Convert, probe durations, trim |
| Transcription | External service (chosen by team) | Must return line-level timestamps — see 6.3 |
| Recap | LLM API (chosen by team) | Must support JSON output |
| Auth | Discord OAuth2 (`identify` scope) | Session cookie, httpOnly |

---

## 3. Local development

```bash
cp .env.example .env
docker compose up -d          # postgres:5432, redis:6379, minio:9000
pnpm install
pnpm db:migrate               # prisma migrate dev
pnpm db:seed                  # demo user, 1 Book, 3 sessions, sample transcript
pnpm dev                      # runs web, api, worker (bot runs separately)
pnpm dev:bot                  # needs a test Discord server + bot token
```

**Mock mode for frontend:** `pnpm dev:web --mock` serves responses from fixtures in `packages/shared/fixtures/` so Savannah can build every screen before the API exists. Fixtures must pass the same Zod schemas as the real API.

### Environment variables

```
# Shared
DATABASE_URL=postgres://app:app@localhost:5432/library
REDIS_URL=redis://localhost:6379
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=library
S3_ACCESS_KEY=...
S3_SECRET_KEY=...

# API
APP_URL=http://localhost:3000
API_URL=http://localhost:4000
SESSION_SECRET=...
DISCORD_CLIENT_ID=...
DISCORD_CLIENT_SECRET=...
DISCORD_REDIRECT_URI=http://localhost:4000/api/v1/auth/discord/callback

# Bot
DISCORD_BOT_TOKEN=...
DISCORD_APP_ID=...

# Worker
TRANSCRIPTION_API_KEY=...
TRANSCRIPTION_PROVIDER=...       # adapter name, see 6.3
LLM_API_KEY=...
LLM_MODEL=...
AUDIO_RETENTION_DAYS=7
```

---

## 4. Database schema (Prisma)

```prisma
model User {
  id         String   @id @default(cuid())
  discordId  String   @unique
  username   String
  avatarUrl  String?
  createdAt  DateTime @default(now())
  memberships BookMember[]
}

enum BookStatus { ACTIVE COMPLETED HIATUS ABANDONED }
enum Visibility { PRIVATE UNLISTED PUBLIC }

model Book {
  id                String     @id @default(cuid())
  title             String
  description       String?
  coverUrl          String?
  system            String?            // "5e", "PF2e", ...
  status            BookStatus @default(ACTIVE)
  visibility        Visibility @default(PRIVATE)
  cadenceDays       Int?               // for streaks / nudges
  discordGuildId    String?
  discordChannelId  String?
  scheduleChannelId String?
  createdById       String
  createdAt         DateTime   @default(now())
  members  BookMember[]
  pages    Page[]
  sessions Session[]
}

enum MemberRole { DM PLAYER VIEWER }

model BookMember {
  bookId           String
  userId           String
  role             MemberRole
  characterName    String?
  recordingConsent Boolean  @default(false)
  joinedAt         DateTime @default(now())
  book Book @relation(fields: [bookId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@id([bookId, userId])
}

enum PageType   { SESSION LORE FREEFORM }
enum PageStatus { DRAFT PUBLISHED }

model Page {
  id          String     @id @default(cuid())
  bookId      String
  type        PageType
  title       String
  contentJson Json?              // LORE/FREEFORM body; null for SESSION pages
  orderIndex  Int
  sessionId   String?    @unique // set for SESSION pages
  tags        String[]
  status      PageStatus @default(PUBLISHED)
  createdById String
  updatedAt   DateTime   @updatedAt
  book          Book @relation(fields: [bookId], references: [id], onDelete: Cascade)
  contributions Contribution[]
}

enum SessionStatus {
  SCHEDULED RECORDING UPLOADED PROCESSING REVIEW DONE CANCELLED FAILED
}

model Session {
  id            String        @id @default(cuid())
  bookId        String
  sessionNumber Int
  scheduledAt   DateTime?
  startedAt     DateTime?
  endedAt       DateTime?
  status        SessionStatus @default(SCHEDULED)
  failureReason String?
  book       Book @relation(fields: [bookId], references: [id], onDelete: Cascade)
  tracks     AudioTrack[]
  transcript Transcript?
  recap      AIRecap?
  drafts     NoteDraft[]
  @@unique([bookId, sessionNumber])
}

model NoteDraft {
  id          String   @id @default(cuid())
  sessionId   String
  authorId    String
  contentJson Json
  updatedAt   DateTime @updatedAt
  session Session @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  @@unique([sessionId, authorId])
}

enum ContributionVisibility { ALL DM_ONLY }

model Contribution {
  id          String   @id @default(cuid())
  pageId      String
  authorId    String
  contentJson Json
  visibility  ContributionVisibility @default(ALL)
  hiddenByDm  Boolean  @default(false)
  createdAt   DateTime @default(now())
  editedAt    DateTime?
  page Page @relation(fields: [pageId], references: [id], onDelete: Cascade)
  @@index([pageId, createdAt])
}

enum TrackSource { CRAIG BOT }

model AudioTrack {
  id            String      @id @default(cuid())
  sessionId     String
  userId        String?             // null until matched to a member
  sourceLabel   String              // Craig filename or Discord username
  source        TrackSource
  storageKey    String?             // null once audio is deleted
  startOffsetMs Int         @default(0)
  durationMs    Int?
  deleteAfter   DateTime
  transcribedAt DateTime?
  session Session @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}

model RecordingConsent {
  sessionId   String
  userId      String
  consentedAt DateTime @default(now())
  @@id([sessionId, userId])
}

model Transcript {
  id        String   @id @default(cuid())
  sessionId String   @unique
  linesJson Json     // TranscriptLine[] — see 6.4
  createdAt DateTime @default(now())
  session Session @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}

enum RecapStatus { DRAFT APPROVED REJECTED }

model AIRecap {
  id            String      @id @default(cuid())
  sessionId     String      @unique
  model         String
  promptVersion String
  contentJson   Json        // RecapContent — see 7.2
  editedJson    Json?       // DM's edited version (shown if present)
  status        RecapStatus @default(DRAFT)
  approvedAt    DateTime?
  session Session @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}
```

Comments, reactions, schedule summaries, and Quest Board tables follow the outline in `PROJECT_SPEC.md` §7 and are added in their milestones.

---

## 5. Permissions

One helper on the server decides everything: `getMembership(userId, bookId) → { role } | null`.

| Action | DM | Player | Viewer | Non-member |
|---|---|---|---|---|
| Read Book, published Pages | ✓ | ✓ | ✓ | only if `UNLISTED`/`PUBLIC` |
| Edit Book settings, members | ✓ | | | |
| Create/edit lore & freeform Pages | ✓ | ✓ | | |
| Read/write **own** NoteDraft | ✓ | ✓ | | |
| Submit Contribution | ✓ | ✓ | | |
| Edit/delete **own** Contribution | ✓ | ✓ | | |
| See `DM_ONLY` Contributions | ✓ | author only | | |
| Hide any Contribution | ✓ | | | |
| See `DRAFT` recap, transcript | ✓ | | | |
| Upload tracks, start processing | ✓ | | | |

**Server-side filtering is required.** `GET /sessions/:id/page` must remove `DM_ONLY` contributions (except the requester's own), contributions with `hiddenByDm` (except for DMs), and unapproved recaps *before* building the response. The frontend never receives data the user shouldn't see.

---

## 6. Recording pipeline

### 6.1 Overview

```
 Phase 1: Craig files uploaded ─┐
                                ├─► AudioTrack rows (one per speaker)
 Phase 2: bot segments ─────────┘          │
                                           ▼
                          [queue: transcribe-track] × N tracks, in parallel
                                           │
                                           ▼
                          [queue: merge-transcript]  (runs when all tracks are done)
                                           │
                                           ▼
                          [queue: generate-recap]
                                           │
                                           ▼
                     Session.status = REVIEW → notify DM
```

Use a BullMQ **flow**: the merge job is the parent of all transcribe jobs, and the recap job is the parent of merge. BullMQ only runs a parent after all its children succeed.

### 6.2 Phase 1 — Craig import

**Frontend (Savannah):** recording upload screen on the session.
1. DM selects the files from Craig's download (one per speaker; a zip also works).
2. For each file, the app requests a presigned URL (`POST /uploads/sign` with `purpose: "audio"`) and uploads straight to storage.
3. App calls `POST /sessions/:id/tracks` with the list of uploaded files.
4. API returns a suggested matching of track → member. The screen shows a dropdown per track (prefilled) and a warning icon on members without recording consent.
5. DM confirms → `POST /sessions/:id/process`.

**Backend (Jaz):**
- Matching: Craig names each file after the speaker. Normalise both sides (lowercase, strip the track number prefix, punctuation, and file extension), then compare with Book members' current Discord usernames and display names. Unmatched tracks get `userId = null` and must be assigned by the DM before processing.
- On `/process`:
  - Reject if any track is unassigned.
  - **Delete tracks whose member has `recordingConsent = false`** from storage, then remove the rows. Log how many were dropped and show the count to the DM.
  - Probe each track with `ffprobe` to fill `durationMs`.
  - Craig tracks start together, so `startOffsetMs = 0` for all of them.
  - Set `Session.status = PROCESSING` and enqueue the flow.
- Upload limits: 500 MB per file, `audio/*` or `.zip`, max 12 tracks per session.

### 6.3 Transcription (per track)

Write a small adapter so the provider can change without touching the pipeline:

```ts
// packages/shared/src/transcription.ts
export interface TranscriptionProvider {
  transcribe(input: { url: string; durationMs: number; language?: string }):
    Promise<{ segments: { startMs: number; endMs: number; text: string }[] }>;
}
```

`transcribe-track` job:
1. Generate a short-lived presigned GET URL for the track (or stream the file if the provider needs an upload).
2. If the provider has a file size or duration limit, split the audio with ffmpeg into chunks (e.g. 20 min, 2 s overlap). Add each chunk's start time to its segments, and drop duplicate text in the overlaps.
3. Store the result as JSON in storage at `transcripts/{sessionId}/{trackId}.json` and set `transcribedAt`.
4. Retries: 3 attempts with exponential backoff. If the job still fails, mark the session `FAILED` with a reason the DM can read ("Transcription failed for Savannah's track — retry?").

Speaker detection should be **off** in the provider: each track is already one person.

### 6.4 Merging tracks into one transcript

```ts
type TranscriptLine = {
  userId: string;
  speakerLabel: string;     // character name if set, else Discord display name
  discordName: string;
  startMs: number;          // relative to the start of the session
  endMs: number;
  text: string;
};
```

Algorithm (`merge-transcript` job):
1. For every track, load its segments and shift them: `startMs += track.startOffsetMs` (same for `endMs`).
2. Attach `userId`, `speakerLabel`, `discordName`.
3. Combine all lines and **sort by `startMs`**, with `userId` as the tiebreaker so the order is the same every run.
4. Join a line onto the previous one when it's the same speaker and the gap is under 1.5 s, so the transcript doesn't have a row per sentence.
5. Drop empty lines and common silence artefacts (e.g. lines that are only "you", "thank you", or "..." under 1 s — tune with real data).
6. Save to `Transcript.linesJson`.

### 6.5 Phase 2 — bot capture

Key idea: **don't pad silence**. Save each burst of speech as its own segment with an offset from the session start. Alignment then comes for free and files stay small.

```ts
// apps/bot/src/recording/recorder.ts (sketch)
const sessionStart = Date.now();
const receiver = connection.receiver;

receiver.speaking.on('start', (userId) => {
  if (!consented.has(userId) || active.has(userId)) return;
  const offsetMs = Date.now() - sessionStart;
  const opus = receiver.subscribe(userId, {
    end: { behavior: EndBehaviorType.AfterSilence, duration: 1000 },
  });
  const ogg = new prism.opus.OggLogicalBitstream({
    opusHead: new prism.opus.OpusHead({ channelCount: 2, sampleRate: 48000 }),
    pageSizeControl: { maxPackets: 10 },
  });
  const key = `audio/${sessionId}/${userId}/${offsetMs}.ogg`;
  active.add(userId);
  pipeline(opus, ogg, uploadStream(key))
    .then(() => registerSegment({ sessionId, userId, key, offsetMs }))
    .finally(() => active.delete(userId));
});
```

Notes:
- Each segment becomes one `AudioTrack` row with `source = BOT` and its own `startOffsetMs`. The pipeline in 6.3 and 6.4 works without changes.
- Many short segments means many transcription calls. Batch them: in the transcribe step, join one person's segments into a single file with ffmpeg, keeping a table of where each segment starts, then map timestamps back. Do this if call count or cost becomes an issue.
- Consent: `/session start` posts a message with **"OK to record me"** / **"Don't record me"** buttons. Store a `RecordingConsent` row per click. People who join voice later get a direct message with the same buttons. Until they click, their audio is never subscribed to.
- Show a recording indicator: set the bot's status to "🔴 Recording" and pin the consent message.
- If the bot disconnects mid-session, reconnect and continue with the same `sessionStart`. Segments already uploaded are safe.
- Discord intents needed: `Guilds`, `GuildVoiceStates`, `GuildMessages`, `MessageContent` (for scheduling).

### 6.6 Retention

A daily job deletes audio files where `deleteAfter < now()` and sets `storageKey = null`. `deleteAfter = processedAt + AUDIO_RETENTION_DAYS`. Transcripts stay until the DM deletes them.

---

## 7. AI recap

### 7.1 Input

- Merged transcript, formatted one line per entry: `[01:14:32] Thorn (Jaz): I check the door for traps.`
- Book context: title, system, member list with character names, and the previous session's approved TL;DR (for continuity).
- Recap tone from Book settings (default: "warm bard's tale").

A 3–4 hour session is roughly 30–50k words. If that's over the model's comfortable limit, use two passes: summarise each hour into notes, then write the recap from those notes.

### 7.2 Output schema

The prompt asks for JSON and the worker validates it with Zod (retry once if it fails).

```ts
type RecapContent = {
  tldr: string;                        // 2–3 sentences
  keyEvents: { timestampMs: number; text: string }[];
  quotes: { speakerLabel: string; text: string; timestampMs: number }[];
  npcs: string[];
  places: string[];
  loot: string[];
  openThreads: string[];
  aiTake: string;                      // "What the AI thought" — short, playful
};
```

Timestamps let the frontend link each event to its point in the transcript.

### 7.3 Prompt versioning

Prompts live in `packages/prompts/recap/v1.md`, `v2.md`, etc. Every `AIRecap` row stores `promptVersion` so we can compare quality across versions. Never edit a published version — add a new one.

### 7.4 Review flow

- `POST /sessions/:id/recap/approve` with an optional `editedJson` → sets `APPROVED`, `Session.status = DONE`, and the recap appears at the top of the session Page.
- `POST /sessions/:id/recap/regenerate` with an optional `{ tone, instructions }` → creates a new draft (keep the old one for comparison until approval).

---

## 8. Drafts and contributions

### 8.1 Rules
- One `NoteDraft` per (session, author). `PUT` replaces it entirely.
- `POST /sessions/:id/draft/submit` body: `{ visibility: "ALL" | "DM_ONLY" }`. It copies the draft into a new `Contribution`, then **clears** the draft (empty doc) so the author can start their next batch of notes. Submitting an empty draft returns `400`.
- Any member can mark their own contribution `DM_ONLY` (useful for players sharing secret plans with the DM). DMs see all of them; players see only their own. *Default — restrict to DMs only if the group prefers.*
- `PATCH /contributions/:id` (author only) sets `editedAt`. The UI shows "edited".
- `DELETE /contributions/:id` (author only) is a hard delete.
- `POST /contributions/:id/hide` (DM only) toggles `hiddenByDm`.

### 8.2 Session Page response

```jsonc
// GET /api/v1/sessions/:id/page
{
  "session": { "id": "s_1", "sessionNumber": 12, "status": "DONE",
               "startedAt": "2026-12-10T19:00:00Z" },
  "recap": {                               // null unless APPROVED, or requester is DM
    "status": "APPROVED",
    "content": { "tldr": "...", "keyEvents": [ ... ], "aiTake": "..." }
  },
  "contributions": [
    {
      "id": "c_1",
      "author": { "id": "u_1", "username": "jaz", "characterName": "Thorn",
                  "avatarUrl": "..." },
      "content": { "type": "doc", "content": [ ... ] },   // TipTap JSON
      "visibility": "ALL",
      "hiddenByDm": false,
      "createdAt": "2026-12-10T21:42:00Z",
      "editedAt": null,
      "canEdit": true                       // computed for the requester
    }
  ],
  "myDraft": { "content": { ... }, "updatedAt": "..." },
  "viewerRole": "PLAYER"
}
```

`canEdit` and `viewerRole` come from the server so the frontend doesn't duplicate permission logic.

---

## 9. API conventions

- Base path `/api/v1`. JSON only. Dates in ISO 8601 UTC.
- IDs are cuid strings.
- Errors:
  ```json
  { "error": { "code": "FORBIDDEN", "message": "Only the DM can approve recaps." } }
  ```
  Codes: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL`.
- Lists are cursor-paginated: `?cursor=...&limit=50` → `{ items, nextCursor }`.
- The OpenAPI document is served at `/api/v1/openapi.json`. The frontend generates its client from it (`pnpm gen:client`).

### Real-time events (WebSocket `/api/v1/ws`)

Clients subscribe per Book: `{ "type": "subscribe", "bookId": "b_1" }`.

| Event | Payload | Who receives it |
|---|---|---|
| `session.status` | `{ sessionId, status }` | All members |
| `recap.ready` | `{ sessionId }` | DMs |
| `contribution.created` | `{ sessionId, contributionId }` | Members allowed to see it |
| `contribution.updated` / `.deleted` | same | same |

The frontend re-fetches the session Page on these events rather than patching state from the payload. Simpler, and permissions stay on the server.

---

## 10. Frontend structure (Savannah)

### Routes

```
/                          → redirect to /library (or /login)
/login
/library                   Library shelf
/books/new
/books/[bookId]            Book cover + table of contents + timeline
/books/[bookId]/settings   Members, roles, characters, consent, visibility, tone
/books/[bookId]/pages/[pageId]          Lore / freeform page (editor)
/books/[bookId]/sessions/[sessionId]    Session page (recap + contributions + my draft)
/books/[bookId]/sessions/[sessionId]/recording   Upload + match tracks, status
/books/[bookId]/sessions/[sessionId]/review      DM recap review
/invite/[code]
```

### Session page layout

```
┌──────────────────────────────────────────────┬──────────────────────┐
│ Session 12 · Dec 10, 2026                    │  My notes (private)  │
│ ┌──────────────────────────────────────────┐ │  ┌────────────────┐  │
│ │ AI recap (approved)                      │ │  │ TipTap editor  │  │
│ │ TL;DR · Key events · Quotes · AI's take  │ │  │ autosaves to   │  │
│ └──────────────────────────────────────────┘ │  │ PUT /draft     │  │
│ ── Contributions ─────────────────────────── │  └────────────────┘  │
│ [avatar] Thorn (Jaz) · 9:42pm · edited       │  [ ] DM only         │
│   ...notes...                     [edit][⋯]  │  [Add to session]    │
│ [avatar] Mira (Savannah) · 10:05pm  🔒DM only │                      │
│   ...notes...                                │                      │
└──────────────────────────────────────────────┴──────────────────────┘
```

On mobile, the "My notes" panel becomes a bottom sheet opened by a floating button.

### Editor (MVP)
- TipTap with StarterKit (headings, bold, italic, lists, blockquote, code), Link, Image, Placeholder.
- Image upload: paste/drop → `POST /uploads/sign` (`purpose: "image"`) → upload → insert URL.
- Draft autosave: debounce 1.5 s after typing stops, and save on blur/unload. Show "Saved" / "Saving…" / "Offline — will retry".
- Read-only rendering of contributions and recap uses the same TipTap schema (`editable: false`), so formatting matches.

### State
- Server data through TanStack Query only. No global store needed for MVP.
- Query keys: `['library']`, `['book', id]`, `['sessionPage', id]`, `['draft', sessionId]`.
- WebSocket events invalidate the matching query keys.

---

## 11. Discord bot (Jaz)

### Linking a server to a Book
`/library link` → bot replies (only visible to the caller) with a button that opens `APP_URL/link?guild=...&channel=...&nonce=...`. The user picks a Book they DM, the API stores `discordGuildId` / `scheduleChannelId`. The nonce expires in 10 minutes.

### `/schedule summarize`
1. Fetch the last 100 messages (or since the last summary) from `scheduleChannelId`.
2. Send them to the LLM with `packages/prompts/schedule/v1.md`, asking for JSON:
   ```ts
   { candidates: { startsAt: string; yes: string[]; maybe: string[]; no: string[] }[],
     bestCandidate: string | null, notes: string }
   ```
3. The prompt gets the server's time zone (Book setting) and today's date so "Friday at 7" resolves to a real date.
4. Post an embed with the candidates and a **"Confirm best time"** button for DMs (same as `/schedule confirm`).
5. Store a `ScheduleSummary` row so the next run only reads newer messages.

### Reminders
On `/schedule confirm`, enqueue delayed BullMQ jobs at T-24h and T-1h. If the session is rescheduled or cancelled, remove those jobs by ID.

---

## 12. Testing

| Layer | What | Tool |
|---|---|---|
| Shared | Zod schemas accept fixtures | Vitest |
| API | Permission matrix in §5 — one test per row, per role | Vitest + Fastify inject + test DB |
| Worker | Merge algorithm: offsets, sorting, joining, tie-breaking | Vitest with recorded fixture segments |
| Worker | Recap JSON validation + retry | Vitest with a mocked LLM |
| Bot | Command handlers with a mocked Discord client | Vitest |
| Web | Session page renders recap, contributions, DM-only badge | Vitest + Testing Library |
| E2E | Log in (mocked OAuth) → create Book → submit contribution → see it | Playwright |

**Golden test:** keep one real (consented) 10-minute, 3-speaker Craig recording in a private test bucket. CI runs the full pipeline against it weekly and checks that every speaker's lines are labelled with the right name.

---

## 13. Build order and task checklist

### Jaz
- [ ] M0: monorepo, docker-compose, Prisma schema, Discord OAuth, `/me`, OpenAPI served
- [ ] M0: fixtures in `packages/shared/fixtures` for every endpoint Savannah needs in M1
- [ ] M1: Books, members (character name, consent), invites
- [ ] M1: Pages (lore/freeform), uploads signing
- [ ] M1: Sessions, NoteDraft, Contribution endpoints + permission tests
- [ ] M1: WebSocket events
- [ ] M2: bot linking, `/schedule summarize`, `/schedule confirm`, reminders
- [ ] M3: track upload + matching, consent drop, transcription adapter, merge, recap, review endpoints
- [ ] M3: retention job, failure handling
- [ ] M3.5: bot voice capture, consent buttons, segment registration

### Savannah
- [ ] M0: app shell, login, design tokens, base components, mock mode
- [ ] M1: Library shelf + filters
- [ ] M1: Book view, table of contents, timeline, settings (members, characters, consent)
- [ ] M1: TipTap editor (MVP set), image upload, lore/freeform pages
- [ ] M1: Session page — contributions list, my-notes panel, autosave, "Add to session", DM-only toggle, edit/delete own
- [ ] M2: sessions list, next/last session + streak widgets
- [ ] M3: recording upload + track matching screen, processing status
- [ ] M3: DM recap review screen (edit, approve, regenerate)
- [ ] M3.5: live recording indicator

### Both
- [ ] Day 1: agree on `packages/shared` schemas for Book, Session, session Page, Contribution, NoteDraft
- [ ] End of each milestone: demo end to end against the real API, not mocks
