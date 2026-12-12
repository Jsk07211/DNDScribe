# IMPLEMENTATION_DETAILS.md — D&D Campaign Scrapbook

**Status:** Draft v0.4
**Last updated:** 2026-12-12
**Companion to:** `PROJECT_SPEC.md` (the *what* and *why*). This doc is the *how*.
**Owners:** Jaz (Supabase backend, texts, worker, bot), Savannah (frontend)

Anything marked **[proposal]** is a suggested choice. Change it if the team prefers something else, then update this doc.

**Frontend stack:** Savannah chooses it. Section 10 is a starting proposal that she can replace.

---

## 1. Repository layout

Monorepo with pnpm workspaces **[proposal]**:

```
/
├── backend/                 # Supabase project; setup steps in backend/README.md   (Jaz)
│   ├── package.json         # Supabase CLI as a pinned dev dependency
│   └── supabase/
│       ├── config.jsonc     # local stack config, Discord auth provider
│       ├── .env.example     # Discord client ID/secret for local auth (copy to .env)
│       ├── migrations/      # SQL: tables, RLS policies, Postgres functions, cron jobs
│       ├── functions/       # Edge Functions (Deno): linq-webhook, phone, send-texts, discord-post
│       ├── tests/           # pgTAP tests for RLS and functions
│       └── seed.sql         # demo user, 1 Book, 3 sessions, a poll, sample transcript
├── apps/
│   ├── web/                 # Frontend, stack chosen by Savannah         (Savannah)
│   ├── worker/              # Recording worker, runs on Jaz's home PC    (Jaz)
│   └── bot/                 # Discord recording bot (M3.5), runs next to the worker (Jaz)
├── packages/
│   ├── shared/              # Generated DB types, Zod schemas for JSON columns, ObjectStore, TranscriptionProvider (both)
│   └── prompts/             # Versioned LLM prompt templates             (Jaz)
└── docs/
    ├── PROJECT_SPEC.md
    └── IMPLEMENTATION_DETAILS.md
```

**Rules:**
- The database schema is the contract between frontend and backend. Regenerate types after every migration (from `backend/`: `pnpm supabase gen types typescript > ../packages/shared/src/database.types.ts`) and commit them.
- JSON columns (`RecapContent`, `TranscriptLine[]`, editor content) have Zod schemas in `packages/shared`. Writers validate against them.
- Edge Functions run on Deno and the worker on Node. Keep `packages/shared` free of runtime-specific imports so both can use it.
- A migration that changes a table the frontend reads needs a review from both Jaz and Savannah.
- Never call Supabase Storage directly from feature code. All file access goes through `ObjectStore` (§14), so we can move to S3.

---

## 2. Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Backend | Supabase (free plan to start) | Postgres 15+, RLS, Auth, Storage, Realtime, Edge Functions, Cron, Queues |
| Language | TypeScript | Edge Functions (Deno), worker and bot (Node) |
| Frontend | Savannah's choice | `supabase-js` with generated types. Rich-text content is stored as the editor's JSON |
| Auth | Supabase Auth, Discord provider (`identify email` scopes, Supabase's default) | `profiles` row created by a trigger on sign-up |
| Permissions | Row-level security policies + `SECURITY DEFINER` Postgres functions | See §5 |
| Jobs | Supabase Cron (pg_cron) + Queues (pgmq) | Reminders, poll texts, recording queue. No Redis |
| Object storage | Supabase Storage, private buckets (`images`, `recordings`) | Accessed only through `ObjectStore` and signed URLs, so it can move to S3 by configuration (§14) |
| Realtime | Supabase Realtime (Postgres changes) | Respects RLS; the frontend refetches on change |
| Texts | Linq Partner API v3 + `@linqapp/sdk` | One-to-one iMessage/RCS/SMS and native iMessage polls. Webhooks signed with HMAC-SHA256 |
| Discord channel posts | Discord channel webhooks | No bot needed |
| Recording worker | Node + ffmpeg, on Jaz's always-on home PC (no GPU) | Polls the `recordings` queue; only makes outgoing connections. Starts on boot; the PC must never sleep |
| Transcription | `TranscriptionProvider` adapter: hosted Whisper large-v3-turbo (`groq` default, `cloudflare` alternative) | Must return segment-level timestamps — see 6.3 |
| Recap | LLM API (chosen by team) | Must support JSON output |
| Bot (M3.5) | discord.js v14 + @discordjs/voice + prism-media | Long-running; runs next to the worker |

### Free plan limits

500 MB database, 1 GB storage, 5 GB transfer, 500k Edge Function calls per month, 2 projects. **The project pauses after a week without activity.** Edge Functions have short CPU and wall-clock limits, which is why audio processing doesn't run there. There's also a per-file upload size limit (around 50 MB on the free plan; check the current value), so Craig uploads must be compressed (see 6.2). Upgrade to Pro before the M4 beta.

---

## 3. Local development

Full first-time setup (Discord app, env files, hosted project) is in `backend/README.md`. Supabase commands run from `backend/`:

```bash
cd backend
corepack enable && pnpm install       # pinned pnpm + Supabase CLI
pnpm supabase start                   # local Postgres, Auth, Storage, Realtime, Studio (Docker)
pnpm supabase db reset                # apply migrations + seed.sql
pnpm supabase functions serve         # run Edge Functions locally
pnpm supabase gen types typescript > ../packages/shared/src/database.types.ts
pnpm supabase test db                 # pgTAP tests (RLS, functions)
ngrok http 54321                      # M2+: public URL so Linq webhooks reach local Edge Functions

pnpm supabase db push                 # apply migrations to the hosted project
pnpm supabase functions deploy        # deploy Edge Functions
```

The worker (M3) and bot (M3.5) run from the repo root: `pnpm --filter worker dev`, `pnpm --filter bot dev`.

Savannah can build against the local stack from day one: `supabase start` + `seed.sql` gives her real data and real RLS behaviour, so no mock server is needed.

### Configuration

Discord login is set up in `backend/supabase/config.jsonc` locally, reading `SUPABASE_AUTH_EXTERNAL_DISCORD_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_DISCORD_SECRET` from `backend/supabase/.env`, and in the dashboard for the hosted project.

```
# Frontend (public)
SUPABASE_URL=...
SUPABASE_ANON_KEY=...

# Edge Function secrets (supabase secrets set ...)
LINQ_API_KEY=...
LINQ_WEBHOOK_SECRET=...
LINQ_PHONE_NUMBER=...            # DNDScribe's sending number
PHONE_ENCRYPTION_KEY=...         # encrypts private.user_phones, keys phone_hash
APP_URL=...
OBJECT_STORE=supabase            # supabase | s3 — see §14
# only when OBJECT_STORE=s3:
S3_BUCKET_IMAGES=...
S3_BUCKET_RECORDINGS=...
S3_REGION=...
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...

# Worker + bot (local .env, never committed)
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...    # bypasses RLS — keep it off shared machines
OBJECT_STORE=supabase            # must match the Edge Functions (plus the S3_* values above)
TRANSCRIPTION_PROVIDER=groq      # groq | cloudflare
TRANSCRIPTION_API_KEY=...
LLM_API_KEY=...
LLM_MODEL=...
RECORDINGS_DIR=~/dndscribe/recordings
AUDIO_RETENTION_DAYS=0           # free plan: delete raw audio right after transcription
DISCORD_BOT_TOKEN=...            # M3.5
DISCORD_APP_ID=...
AUTO_END_GRACE_MS=120000         # M3.5: end the session 2 min after the channel empties
MAX_SESSION_HOURS=6
```

---

## 4. Database schema

Shown in Prisma notation for readability. Implement it as SQL migrations in `backend/supabase/migrations/`. IDs are UUIDs, and `User.id` is the `auth.users.id` from Supabase Auth.

```prisma
model User {                              // public.profiles
  id         String   @id                 // = auth.users.id
  discordId  String   @unique
  username   String
  avatarUrl  String?
  textsEnabled Boolean @default(false)
  createdAt  DateTime @default(now())
  memberships BookMember[]
}

model UserPhone {                         // private.user_phones — not exposed to clients
  userId          String   @id
  phoneEncrypted  String                  // E.164, encrypted with PHONE_ENCRYPTION_KEY
  phoneHash       String   @unique        // keyed hash, to look up webhook senders
  verifiedAt      DateTime?
}

enum BookStatus { ACTIVE COMPLETED HIATUS ABANDONED }
enum Visibility { PRIVATE UNLISTED PUBLIC }

model Book {
  id                String     @id @default(uuid())
  title             String
  description       String?
  coverUrl          String?
  system            String?            // "5e", "PF2e", ...
  status            BookStatus @default(ACTIVE)
  visibility        Visibility @default(PRIVATE)
  cadenceDays       Int?               // for streaks / nudges
  timezone          String             // IANA zone, for showing poll times
  discordGuildId    String?            // M3.5 bot recording
  discordChannelId  String?
  createdById       String?            // null after the creator deletes their account
  createdAt         DateTime   @default(now())
  members  BookMember[]
  pages    Page[]
  sessions Session[]
}

model BookSecret {                        // DM-only columns kept in their own table for RLS
  bookId            String  @id
  discordWebhookUrl String?             // channel posts for polls + reminders
}

enum MemberRole { DM PLAYER VIEWER }

model BookMember {
  bookId           String
  userId           String
  role             MemberRole
  characterName    String?
  recordingConsent Boolean  @default(false)
  joinedAt         DateTime @default(now())
  @@id([bookId, userId])
}

model Invite {
  code        String     @id              // random, URL-safe, ~10 chars
  bookId      String
  role        MemberRole @default(PLAYER) // never DM; promote after joining
  createdById String?
  expiresAt   DateTime?
  maxUses     Int?
  uses        Int        @default(0)
  revokedAt   DateTime?
  createdAt   DateTime   @default(now())
}

enum PageType   { SESSION LORE FREEFORM }
enum PageStatus { DRAFT PUBLISHED }

model Page {
  id          String     @id @default(uuid())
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
}

enum SessionStatus {
  SCHEDULED RECORDING UPLOADED PROCESSING REVIEW DONE CANCELLED FAILED
}

model Session {
  id              String        @id @default(uuid())
  bookId          String
  sessionNumber   Int
  scheduledAt     DateTime?
  startedAt       DateTime?
  endedAt         DateTime?
  endedReason     String?               // "command" | "channel_empty" | "max_duration" | "bot_restart"
  status          SessionStatus @default(SCHEDULED)
  failureReason   String?
  reminder24hSentAt DateTime?           // cleared when the session is rescheduled
  reminder1hSentAt  DateTime?
  @@unique([bookId, sessionNumber])
}

model NoteDraft {
  id          String   @id @default(uuid())
  sessionId   String
  authorId    String
  contentJson Json
  updatedAt   DateTime @updatedAt
  @@unique([sessionId, authorId])
}

enum ContributionVisibility { ALL DM_ONLY }

model Contribution {
  id          String   @id @default(uuid())
  pageId      String
  authorId    String?                    // null after account deletion → "Former member"
  contentJson Json
  visibility  ContributionVisibility @default(ALL)
  hiddenByDm  Boolean  @default(false)
  createdAt   DateTime @default(now())
  editedAt    DateTime?
  @@index([pageId, createdAt])
}

enum TrackSource { CRAIG BOT }

model AudioTrack {
  id            String      @id @default(uuid())
  sessionId     String
  userId        String?             // null until matched to a member
  sourceLabel   String              // Craig filename or Discord username
  source        TrackSource
  storageKey    String?             // CRAIG: ObjectStore key; BOT: path under RECORDINGS_DIR. Null once deleted
  startOffsetMs Int         @default(0)
  durationMs    Int?
  deleteAfter   DateTime
  transcribedAt DateTime?
}

model RecordingConsent {
  sessionId   String
  userId      String
  consentedAt DateTime @default(now())
  @@id([sessionId, userId])
}

model Transcript {
  id        String   @id @default(uuid())
  sessionId String   @unique
  linesJson Json     // TranscriptLine[] — see 6.4
  createdAt DateTime @default(now())
}

enum RecapStatus { DRAFT APPROVED REJECTED }

model AIRecap {
  id            String      @id @default(uuid())
  sessionId     String      @unique
  model         String
  promptVersion String
  contentJson   Json        // RecapContent — see 7.2
  editedJson    Json?       // DM's edited version (shown if present)
  status        RecapStatus @default(DRAFT)
  approvedAt    DateTime?
}

enum PollStatus { OPEN CONFIRMED CANCELLED }
enum VoteAnswer { YES MAYBE NO }
enum VoteSource { APP TEXT }

model SchedulePoll {
  id                String     @id @default(uuid())
  bookId            String
  createdById       String
  closesAt          DateTime?
  status            PollStatus @default(OPEN)
  confirmedOptionId String?
  createdAt         DateTime   @default(now())
}

model PollOption {
  id       String   @id @default(uuid())
  pollId   String
  startsAt DateTime
}

model PollVote {
  optionId  String
  userId    String
  answer    VoteAnswer
  source    VoteSource
  updatedAt DateTime   @updatedAt
  @@id([optionId, userId])
}

model PollText {                          // one iMessage poll sent to one player
  pollId            String
  userId            String
  linqChatId        String                // the player's 1:1 chat with DNDScribe
  linqPollMessageId String   @unique
  optionMapJson     Json                  // Linq option ID → PollOption.id
  @@id([pollId, userId])
}

model LinqEvent {                         // dedupes webhook deliveries
  eventId    String   @id
  receivedAt DateTime @default(now())
}

model WorkerHeartbeat {                   // lets the app show "processing is offline"
  kind       String   @id                 // "worker" | "bot"
  lastSeenAt DateTime
}
```

All foreign keys cascade on delete from their Book or Session. References to users are `on delete set null` where content should survive account deletion (`Contribution.authorId`, `createdById` columns), and `on delete cascade` for personal data (drafts, votes, memberships, consent, phone). Comments, reactions, and Quest Board tables follow the outline in `PROJECT_SPEC.md` §7 and are added in their milestones.

---

## 5. Permissions (row-level security)

The frontend talks to the database directly, so **every rule below is enforced by RLS policies or Postgres functions, never only in the UI.**

- One SQL helper, `book_role(book_id uuid) returns member_role`, returns the caller's role from `auth.uid()` (or null). It's `SECURITY DEFINER` and `STABLE`, and every policy uses it.
- Enable RLS on every table in `public`. A table without policies is closed by default, so that's the safe failure.
- Sensitive data lives where clients can't read it at all: phone numbers in the `private` schema (not exposed through the API), and the Discord channel webhook in `book_secrets` (DM-only policy).
- Actions with side effects are `SECURITY DEFINER` functions called with `rpc()`. Each checks `book_role()` itself before doing anything.
- Column grants limit direct updates: `profiles.texts_enabled` only; Book settings except `discord_guild_id`/`discord_channel_id` (set by `link_discord()` in M3.5); on `book_members`, `role` (DM only), `character_name` (self or DM) and `recording_consent` (self only, never on someone's behalf), checked by a guard trigger. Inserts and deletes of Books go through RPCs.
- **Reading Books:** the `books` table shows members their Books plus `PUBLIC` ones. `UNLISTED` Books are fetched by ID with `rpc('get_book', { p_book_id })`, because a table policy can't stop someone listing every unlisted Book.
- Only the worker, bot, and Edge Functions use the service-role key, which bypasses RLS. It never goes to the frontend.

| Action | DM | Player | Viewer | Non-member |
|---|---|---|---|---|
| Read Book, published Pages | ✓ | ✓ | ✓ | only if `UNLISTED`/`PUBLIC` |
| Edit Book settings, members | ✓ | | | |
| Create, list, revoke invites | ✓ | | | |
| Accept an invite | | | | ✓ (valid code) |
| Leave a Book | ✓ unless last DM | ✓ | ✓ | |
| Delete the Book | ✓ | | | |
| Create/edit lore & freeform Pages | ✓ | ✓ | | |
| Read/write **own** NoteDraft | ✓ | ✓ | | |
| Submit Contribution | ✓ | ✓ | | |
| Edit/delete **own** Contribution | ✓ | ✓ | | |
| See `DM_ONLY` Contributions | ✓ | author only | | |
| See contributions with `hiddenByDm` | ✓ | | | |
| Hide any Contribution | ✓ | | | |
| See `DRAFT` recap, transcript | ✓ | | | |
| Upload tracks, start processing | ✓ | | | |
| Create, confirm, cancel scheduling polls | ✓ | | | |
| Vote in scheduling polls | ✓ | ✓ | | |
| See or change the Discord channel webhook | ✓ | | | |
| See a phone number | never through the API — only masked, own, via an Edge Function | | | |

### Membership rules

- **Creating a Book:** `rpc('create_book', { p_title, p_timezone, p_description?, p_system?, p_visibility? })` inserts the Book and makes the caller its DM, and returns the Book.
- **Invites:** the `invites` table has no client read policy. DMs manage invites through `rpc('create_invite', { p_book_id, p_role?, p_expires_at?, p_max_uses? })` (returns the row; share its 11-character `code`), `rpc('list_invites', { p_book_id })` and `rpc('revoke_invite', { p_code })`. `rpc('accept_invite', { p_code })` returns the Book's ID. It locks the row (`for update`), checks it isn't revoked, expired, or used up, adds the caller with the invite's role, and increments `uses`. Accepting while already a member is a no-op. Invites can't grant `DM`; DMs promote members afterwards.
- **At least one DM:** a constraint trigger on `book_members` rejects any delete or role change that would leave a Book with no DM (error hint `LAST_DM`). The app catches it and offers **Delete campaign** instead. Members leave with `rpc('leave_book', { p_book_id })`; DMs remove members by deleting their `book_members` row. `rpc('delete_book', { p_book_id, p_confirm_title })` (DM only) requires the Book's title typed back, deletes its Storage objects through `ObjectStore`, then deletes the Book (everything cascades).
- **Account deletion:** the `delete-account` Edge Function first checks the user isn't the last DM of any Book (if they are, it returns those Books so the app can prompt to hand over or delete). Then it deletes the user's audio files, relabels their transcript lines to `"Former member"` (`userId` null), and deletes the `auth.users` row. Foreign keys do the rest: contributions keep their content with `authorId` null, and personal data cascades away. The frontend shows `authorId = null` as **"Former member"** with a generic avatar.

**Example policy (contributions):**

```sql
create policy contributions_select on contributions for select using (
  book_role(book_id_of_page(page_id)) = 'DM'
  or author_id = auth.uid()
  or (book_role(book_id_of_page(page_id)) is not null
      and visibility = 'ALL' and not hidden_by_dm)
);
```

Test the whole table with pgTAP (`backend/supabase/tests/`): one test per row per role, run as each role with `set local role authenticated` and a faked `auth.uid()`.

---

## 6. Recording pipeline

### 6.1 Overview

```
 Phase 1: Craig files uploaded to Storage ─┐
                                           ├─► AudioTrack rows (one per speaker)
 Phase 2: bot segments on local disk ──────┘          │
                                                      ▼  start_processing() → message on `recordings` queue
                       ┌──────────────── worker on Jaz's home PC ─────────────────┐
                       │ read queue → for each track: fetch audio → transcribe     │
                       │ → merge all tracks → generate recap → write results back  │
                       └───────────────────────────────────────────────────────────┘
                                                      │
                                                      ▼
                             Session.status = REVIEW → DM notified (Realtime + text)
```

- The queue is a Supabase Queue (pgmq) named `recordings`, with one message per session. The worker reads with a visibility timeout (e.g. 30 min) and deletes the message only when the session reaches `REVIEW`. If the machine sleeps or crashes mid-job, the message becomes visible again and the work is retried.
- The worker processes one session at a time and transcribes that session's tracks in sequence (or a few in parallel if the hardware allows). No fan-out across machines is needed.
- Each step is idempotent: it skips tracks that already have `transcribedAt`, and the merge and recap steps overwrite their results. Retries are safe.
- Every status change goes into `Session.status`, which the frontend sees through Realtime.
- The worker and bot update their `worker_heartbeats` row every 30 seconds. The app shows "Recap processing is offline" when the worker hasn't checked in for 2 minutes, for example when the home PC is off or restarting.

### 6.2 Phase 1 — Craig import

**Frontend (Savannah):** recording upload screen on the session.
1. DM selects the files from Craig's download (one per speaker). Ask for Craig's **Opus or MP3** export: lossless files are too large for the free plan's upload limit.
2. For each file, the app calls the `sign-upload` Edge Function (`purpose: "recording"`), which checks the caller is a DM of the Book and returns a signed upload URL for `craig/{sessionId}/{filename}`. The app uploads straight to that URL.
3. The app calls `rpc('register_tracks', { session_id, files })`, which returns a suggested matching of track → member. The screen shows a dropdown per track (prefilled) and a warning icon on members without recording consent.
4. DM confirms → `rpc('start_processing', { session_id, assignments })`.

**Backend (Jaz):**
- Matching: Craig names each file after the speaker. Normalise both sides (lowercase, strip the track number prefix, punctuation, and file extension), then compare with Book members' current Discord usernames and display names. Unmatched tracks get `userId = null` and must be assigned by the DM before processing.
- `start_processing`:
  - Rejects the call if any track is unassigned.
  - **Marks tracks whose member has `recordingConsent = false` for deletion and removes their rows.** The worker deletes the files from Storage first thing. Return the number dropped so the DM sees it.
  - Craig tracks start together, so `startOffsetMs = 0` for all of them.
  - Sets `Session.status = PROCESSING` and sends a message to the `recordings` queue.
- The worker probes each track with `ffprobe` to fill `durationMs`.
- Limits: `audio/*` only, max 12 tracks per session, file size limited by the Storage plan.

### 6.3 Transcription (per track)

The worker always has the audio as a local file, so the adapter takes a file path:

```ts
// packages/shared/src/transcription.ts
export interface TranscriptionProvider {
  transcribe(input: { filePath: string; durationMs: number; language?: string }):
    Promise<{ segments: { startMs: number; endMs: number; text: string }[] }>;
}
```

Adapters:
- `groq` (default): Whisper large-v3-turbo, about $0.04 per audio hour.
- `cloudflare`: Workers AI Whisper large-v3-turbo, about $0.03 per audio hour, with a free daily allowance.

Rough cost for a 3-hour session with 5 players: ~$0.60 from Craig tracks (they include silence), ~$0.10 from bot recordings (speech only). Both providers limit upload size, so the chunking step below always applies. The worker PC has no GPU, so local Whisper isn't used.

For each track:
1. Get the file: download Craig tracks through `ObjectStore`, or read bot segments from `RECORDINGS_DIR`.
2. If the provider has a size or duration limit, split the audio with ffmpeg into chunks (e.g. 20 min, 2 s overlap). Add each chunk's start time to its segments, and drop duplicate text in the overlaps.
3. Save the segments to `recordings/transcripts/{sessionId}/{trackId}.json` (or local disk) and set `transcribedAt`.
4. If a track fails 3 times, mark the session `FAILED` with a reason the DM can read ("Transcription failed for Savannah's track — retry?"). Retrying calls `start_processing` again.

Turn speaker detection **off** in the provider: each track is already one person.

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

Algorithm:
1. For every track, load its segments and shift them: `startMs += track.startOffsetMs` (same for `endMs`).
2. Attach `userId`, `speakerLabel`, `discordName`.
3. Combine all lines and **sort by `startMs`**, with `userId` as the tiebreaker so the order is the same every run.
4. Join a line onto the previous one when it's the same speaker and the gap is under 1.5 s, so the transcript doesn't have a row per sentence.
5. Drop empty lines and common silence artefacts (e.g. lines that are only "you", "thank you", or "..." under 1 s — tune with real data).
6. Save to `Transcript.linesJson`.

### 6.5 Phase 2 — bot capture (M3.5)

The bot runs on the same machine as the worker, so **segments are written to local disk and never uploaded**. That avoids the storage limits completely.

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
  const path = join(RECORDINGS_DIR, sessionId, userId, `${offsetMs}.ogg`);
  active.add(userId);
  pipeline(opus, ogg, createWriteStream(path))
    .then(() => registerSegment({ sessionId, userId, path, offsetMs }))
    .finally(() => active.delete(userId));
});
```

**Ending the session automatically:**

```ts
// apps/bot/src/recording/autoEnd.ts (sketch)
client.on('voiceStateUpdate', (oldState, newState) => {
  const rec = recordings.get(oldState.guild.id);
  if (!rec) return;
  const humans = rec.channel.members.filter((m) => !m.user.bot).size;
  if (humans === 0 && !rec.emptyTimer) {
    rec.emptyTimer = setTimeout(() => endSession(rec, 'channel_empty'), AUTO_END_GRACE_MS);
  } else if (humans > 0 && rec.emptyTimer) {
    clearTimeout(rec.emptyTimer);          // someone came back (e.g. a dropped connection)
    rec.emptyTimer = undefined;
  }
});
```

`endSession(rec, reason)`:
1. Stop subscribing, wait for open segment streams to finish writing, and leave the voice channel.
2. Set `Session.endedAt`, `endedReason`, and `status = UPLOADED`.
3. Call `start_processing` for the session. Consent was already enforced at capture time, so there's nothing for the DM to confirm.
4. Post in the text channel: "Session ended — the recap will be ready for the DM to review." Clear the recording status and unpin the consent message.

The session also ends:
- when the DM runs `/session end` (`endedReason = "command"`)
- after `MAX_SESSION_HOURS` as a safety net (`"max_duration"`)
- on bot startup, for any session still `RECORDING` whose voice connection is gone: process what was recorded (`"bot_restart"`)

Notes:
- Each segment becomes one `AudioTrack` row with `source = BOT`, its local path as `storageKey`, and its own `startOffsetMs`. The pipeline in 6.3 and 6.4 works without changes.
- Many short segments means many transcription calls. Before transcribing, join one person's segments into a single file with ffmpeg, keeping a table of where each segment starts, then map timestamps back.
- Picking the campaign: `/session start` takes an optional `campaign` option, with autocomplete listing the Books linked to this server. Without it, the bot uses the linked Book with the most recent session (falling back to the most recently linked). The caller must be a DM of that Book. The bot's first message names the campaign ("Recording for **Curse of Strahd**"), so a wrong default is caught before anyone plays.
- Consent: `/session start` posts a message with **"OK to record me"** / **"Don't record me"** buttons. Store a `RecordingConsent` row per click. People who join voice later get a direct message with the same buttons. Until they click, their audio is never subscribed to.
- Show a recording indicator: set the bot's status to "🔴 Recording" and pin the consent message.
- If the bot disconnects briefly, reconnect and continue with the same `sessionStart`. Segments already written are safe.
- On shutdown (Ctrl-C, a PC restart or Windows update), the bot finishes writing open segments and exits **without** ending the session. On startup, restart recovery decides what to do.
- Discord intents needed: `Guilds`, `GuildVoiceStates`.

### 6.6 Retention

On the free plan, `AUDIO_RETENTION_DAYS=0`: the worker deletes each raw audio file (through `ObjectStore` for Craig tracks, from disk for bot segments) as soon as its track is transcribed, and sets `storageKey = null`. With a bigger plan, a daily Cron job deletes files where `deleteAfter < now()`. Transcripts stay until the DM deletes them.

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

- `rpc('approve_recap', { session_id, edited_json? })` (DM only) sets `APPROVED` and `Session.status = DONE`. The recap appears at the top of the session Page, and players with texts on get a "recap is ready" text.
- `rpc('regenerate_recap', { session_id, tone?, instructions? })` (DM only) sends the session back to the `recordings` queue for a new draft. The worker skips transcription because the transcript already exists. Keep the old draft for comparison until approval.

---

## 8. Drafts and contributions

### 8.1 Rules
- One `NoteDraft` per (session, author), written with an upsert. RLS allows only the author to read or write it.
- `rpc('submit_draft', { session_id, visibility })` copies the draft into a new `Contribution`, then **clears** the draft (empty doc) so the author can start their next batch of notes. An empty draft raises an error.
- Any member can mark their own contribution `DM_ONLY` (useful for players sharing secret plans with the DM). DMs see all of them; players see only their own. *Default — restrict to DMs only if the group prefers.*
- Authors update their own contributions directly (RLS: `author_id = auth.uid()`). A trigger sets `editedAt`, and the UI shows "edited".
- Authors delete their own contributions directly (hard delete).
- `rpc('toggle_hidden', { contribution_id })` (DM only) toggles `hiddenByDm`. Players can't change that column; a trigger rejects it.

### 8.2 Reading a session page

The frontend reads the session, its approved recap, the contributions it's allowed to see, and its own draft as separate queries (or one `session_page` view). RLS has already removed everything the caller shouldn't see. `canEdit` is simply `author_id = my user ID`, and the viewer's role comes from their `book_members` row. The frontend can use both for showing buttons, because the database enforces the rules regardless.

---

## 9. Conventions

- Tables and columns are `snake_case` in SQL; generated types follow them.
- Dates are `timestamptz`, shown in the Book's `timezone` (or the viewer's).
- RPC arguments are prefixed `p_` (e.g. `rpc('accept_invite', { p_code })`), so they never clash with column names inside the function.
- Postgres functions raise errors with a stable code in `hint`, e.g. `raise exception 'Only the DM can approve recaps' using errcode = 'P0001', hint = 'FORBIDDEN'`. Codes: `FORBIDDEN`, `NOT_FOUND`, `VALIDATION`, `CONFLICT`.
- Lists use keyset pagination (`order by created_at desc, id desc` with `.lt()` on the last row) when they can grow large.

### Realtime

The frontend subscribes to Postgres changes for the Book it's showing: `sessions` (status), `poll_votes`, `contributions`, `ai_recaps`. Realtime applies RLS, so each user only receives changes to rows they can see. On a change, **refetch** the affected query rather than patching state from the payload.

---

## 10. Frontend structure (Savannah)

**[proposal]** Savannah chooses the stack. The routes and layout below work with any stack. The editor and state notes assume TipTap and TanStack Query, and she can replace them.

### Routes

```
/                          → redirect to /library (or /login)
/login
/settings                  Profile, optional phone number and texts
/library                   Library shelf
/books/new
/books/[bookId]            Book cover + table of contents + timeline
/books/[bookId]/settings   Members, roles, characters, consent, Discord channel webhook, visibility, tone
/books/[bookId]/pages/[pageId]          Lore / freeform page (editor)
/books/[bookId]/polls/[pollId]          Scheduling poll: vote, results, confirm (DM)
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
│ └──────────────────────────────────────────┘ │  │ note_drafts    │  │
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
- Image upload: paste/drop → `sign-upload` Edge Function (`purpose: "image"`) → upload to the signed URL → insert the returned key. Display images through signed or public URLs from the same function, never hardcoded bucket URLs.
- Draft autosave: debounce 1.5 s after typing stops, and save on blur/unload. Show "Saved" / "Saving…" / "Offline — will retry".
- Read-only rendering of contributions and recap uses the same TipTap schema (`editable: false`), so formatting matches.

### State
- Server data through TanStack Query wrapping `supabase-js`. No global store needed for MVP.
- Query keys: `['library']`, `['book', id]`, `['sessionPage', id]`, `['draft', sessionId]`, `['poll', id]`.
- Realtime changes invalidate the matching query keys.

---

## 11. Scheduling, texts, and the Discord bot (Jaz)

### Polls
- `rpc('create_poll', { book_id, options: startsAt[], closes_at? })` (DM only) creates the poll and options, then sends one message per member with `textsEnabled` to the `texts` queue, plus a Discord channel post if the Book has a webhook.
- Players write their votes to `poll_votes` directly. RLS allows only their own rows, and only on open polls in their Books.
- Results come from a `poll_results` view: each option with yes/maybe/no counts and names, plus the members who haven't voted. The best option has the most yes votes, then the fewest no votes, then the earliest time.
- `rpc('confirm_poll', { poll_id, option_id })` (DM only) creates a `Session`, marks the poll `CONFIRMED`, and queues confirmation texts and a Discord post.
- Times are shown in the Book's `timezone`.

### Phone numbers (private)
- Edge Function `phone-start { phone }` normalises the number to E.164 and texts a 6-digit code from `LINQ_PHONE_NUMBER`. `phone-verify { code }` stores the number in `private.user_phones`, sets `verifiedAt`, and turns `textsEnabled` on. Codes expire after 10 minutes, with at most 5 attempts.
- The number is stored encrypted, plus a keyed hash for looking up webhook senders. Only Edge Functions (service role) can read `private.user_phones`.
- Edge Function `phone-get` returns only the caller's own number, masked (`•••• 4567`). Never log numbers.
- `phone-delete` removes the row and sets `textsEnabled = false`. Replying "STOP" also sets `textsEnabled = false`.

### Sending texts
All texts are one-to-one between DNDScribe's number and one player. **Never create group chats**: they would show every member's number to the group.
- Texts go through the `texts` queue. A Cron job calls the `send-texts` Edge Function every minute, which reads a batch, sends through Linq, and deletes the messages it sent.
- **New poll:** on iMessage, send a native poll with one option per candidate time, and store a `PollText` with Linq's option IDs. SMS and RCS have no native polls, so send a link to the poll page instead. The first message in a new chat can't contain links, so send a short intro first, then the link.
- **Confirmation:** "Session 13 is on Fri Dec 19 at 7pm."
- **Reminders:** a Cron job every 5 minutes finds sessions starting within 24h (or 1h) whose `reminder24hSentAt` (or `reminder1hSentAt`) is null, queues the texts and Discord posts, and sets the column. Rescheduling a session clears both columns, so there are no jobs to cancel.
- **Recap ready:** to DMs when a recap is ready to review, and to players when it's published.

### Incoming webhooks (Edge Function `linq-webhook`)
Deploy with `--no-verify-jwt`, since Linq doesn't send a Supabase token. The signature check below is the authentication.
1. Verify the HMAC-SHA256 signature with `LINQ_WEBHOOK_SECRET`. Reject anything unsigned. Insert the event ID into `linq_events` and stop if it already exists.
2. Look up the sender by `phoneHash`. Ignore unknown numbers.
3. `poll.vote.added` / `poll.vote.removed`: find the `PollText` by poll message ID, map the Linq option to a `PollOption`, then set the vote to `YES` (added) or delete it (removed), with `source = TEXT`. iMessage polls have no "maybe", so MAYBE is only available in the app.
4. `message.received`: handle "next", "recap", and "STOP". Don't store the text.
5. Return 200 quickly. Replies go through the `texts` queue.

### Discord channel posts
If the Book has a `discordWebhookUrl` (in `book_secrets`), the `discord-post` Edge Function posts new polls (with a link), confirmations, and reminders to it. Only accept `https://discord.com/api/webhooks/...` URLs. Only DMs can see or change it, because anyone with the URL can post to the channel.

### Discord bot (M3.5)
The bot is only for voice recording (see 6.5) and normally runs next to the worker. `/library link` replies (only visible to the caller) with a button that opens `APP_URL/link?guild=...&channel=...&nonce=...`. The user picks a Book where they're a DM, and `rpc('link_discord', ...)` stores `discordGuildId` / `discordChannelId`. Several Books can be linked to the same server; see 6.5 for how `/session start` picks one. The nonce expires in 10 minutes.

---

## 12. Testing

| Layer | What | Tool |
|---|---|---|
| Database | Permission table in §5 — one test per row, per role; `private` schema unreachable as `authenticated` | pgTAP (`supabase test db`) |
| Database | `submit_draft`, `confirm_poll`, `approve_recap`, `start_processing` rules | pgTAP |
| Shared | Zod schemas accept seed data and sample worker output | Vitest |
| Worker | Merge algorithm: offsets, sorting, joining, tie-breaking | Vitest with recorded fixture segments |
| Worker | Recap JSON validation + retry; idempotent retries after a crash | Vitest with a mocked LLM |
| Texts | Webhook signature check, dedupe, iMessage vote sync, phone never readable by clients | Deno test with recorded Linq payloads |
| Bot (M3.5) | Auto-end: grace timer starts when the channel empties, cancels on rejoin, ends after the grace period; restart recovery | Vitest with a mocked Discord client and fake timers |
| Web | Session page renders recap, contributions, DM-only badge | Savannah's choice |
| Storage | `ObjectStore` contract tests pass for both `supabase` and `s3` (against MinIO or a test bucket); `sign-upload` refuses non-DMs for recordings | Vitest / Deno test |
| E2E | Log in → create Book → submit contribution → see it | Playwright against the local Supabase stack |

**Golden test:** keep one real (consented) 10-minute, 3-speaker Craig recording outside the repo. Run the full pipeline against it before each demo, and check that every speaker's lines are labelled with the right name.

---

## 13. Build order and task checklist

### Jaz
- [ ] M0: Supabase project, local stack, Discord auth, `profiles` trigger, `book_role()`, first RLS policies, seed data
- [ ] M1: Books, members (character name, consent), invites + `accept_invite`, last-DM trigger, `delete_book`, `delete-account`
- [ ] M1: Pages (lore/freeform), image bucket
- [ ] M1: Sessions, NoteDraft, Contribution policies + `submit_draft`, pgTAP permission tests
- [ ] M2: polls + `poll_results`, Cron + Queues, phone Edge Functions, Linq poll texts + webhook, reminders, Discord channel posts
- [ ] M1: `ObjectStore` (Supabase implementation) + `sign-upload` Edge Function, used for images from the start
- [ ] M3: worker heartbeat, recording bucket, `register_tracks` + `start_processing`, worker, transcription adapters (Groq first), merge, recap, review functions
- [ ] M3: retention, failure handling
- [ ] M3.5: Discord bot next to the worker, `/library link`, voice capture to local disk, consent buttons, auto-end, restart recovery
- [ ] M4: upgrade Supabase to Pro; decide where the worker and bot run full-time; move storage to S3 if it's cheaper

### Savannah
- [ ] M0: choose the stack, app shell, Discord login with Supabase Auth, design tokens, base components
- [ ] M1: Library shelf + filters
- [ ] M1: Book view, table of contents, timeline, settings (members, characters, consent)
- [ ] M1: rich-text editor (MVP set), image upload, lore/freeform pages
- [ ] M1: Session page — contributions list, my-notes panel, autosave, "Add to session", DM-only toggle, edit/delete own
- [ ] M2: poll create/vote/results/confirm, phone opt-in settings, Discord webhook setting, sessions list, next/last session + streak widgets
- [ ] M3: recording upload + track matching screen, processing status, "processing is offline" banner from `worker_heartbeats`
- [ ] M3: DM recap review screen (edit, approve, regenerate)
- [ ] M3.5: live recording indicator, "session ended automatically" status

### Both
- [ ] Day 1: agree on the first migration — Book, BookMember, Session, Page, Contribution, NoteDraft
- [ ] End of each milestone: demo end to end against the hosted Supabase project

---

## 14. Object storage (Supabase Storage now, S3 later)

We host on Supabase. The one switch we plan for is moving file storage to S3 if it's cheaper. To keep that a configuration change:

1. **One interface for all file access**, in `packages/shared/src/objectStore.ts`:

   ```ts
   export interface ObjectStore {
     signUpload(bucket: Bucket, key: string, contentType: string): Promise<{ url: string; headers?: Record<string, string> }>;
     signDownload(bucket: Bucket, key: string, expiresInSec?: number): Promise<string>;
     get(bucket: Bucket, key: string): Promise<ReadableStream>;      // worker
     delete(bucket: Bucket, key: string): Promise<void>;
   }
   type Bucket = 'images' | 'recordings';
   ```

   Two implementations: `supabase` (Storage's signed upload and download URLs) and `s3` (AWS SDK presigned URLs). `OBJECT_STORE` picks one, in the Edge Functions and the worker alike. Keep the shared code free of Node-only imports so Deno can use it too.
2. **The frontend never talks to a bucket directly.** It asks the `sign-upload` and `sign-download` Edge Functions for URLs. Those functions do the permission checks (`book_role()`), not Storage policies, because S3 has no RLS. Nothing else changes when the store does.
3. **The database stores keys, never URLs.** `coverUrl`, image references in editor JSON, and `AudioTrack.storageKey` hold keys like `books/{bookId}/cover.png`. URLs are signed when needed.
4. **Same key layout in both stores:** `images/books/{bookId}/...`, `recordings/craig/{sessionId}/{filename}`, `recordings/transcripts/{sessionId}/{trackId}.json`.

**Switching to S3:**
1. Create the two buckets (private, block public access) and an IAM user limited to them.
2. Set CORS on the buckets so the app's origin can `PUT` uploads.
3. Copy existing files across with the same keys (`aws s3 sync` from a Supabase Storage S3 endpoint, or a one-off script).
4. Set `OBJECT_STORE=s3` and the `S3_*` values in the Edge Function secrets and the worker's `.env`.

The database, the frontend, and feature code don't change.
