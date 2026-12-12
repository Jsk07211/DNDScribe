# DNDScribe web

The frontend for DNDScribe. Next.js, TypeScript, Tailwind, and `supabase-js`.

## Run it

```bash
cd apps/web
pnpm install
cp .env.example .env.local   # add the Supabase URL and publishable key
pnpm dev                     # http://localhost:3000
```

The app runs without keys too. It shows sample campaigns, and only the Discord button needs Supabase.

## What's here

- `/login`: Discord login over a rotating tavern backdrop.
- `/library`: your shelf of Books, with status and role filters.
- `/books/[bookId]`: cover, timeline of sessions, story so far, lore, pages, party.
- `/books/[bookId]/sessions/[sessionId]`: AI recap and DM notes side by side, then party notes and your private notes.
- `/settings`: profile, texts, and account (placeholders for now).

## Where things live

- `lib/data.ts`: the only place that loads data. It returns sample data today. Swap in `supabase-js` queries when the tables exist.
- `lib/sample-data.ts`: the sample campaigns.
- `lib/types.ts`: data shapes, following `docs/IMPLEMENTATION_DETAILS.md`.
- `app/globals.css`: colours and fonts (browns, reds, earth tones; Cinzel and Alegreya).
- `public/taverns/`: drop tavern images here and they join the login backdrop.

## Open items

- DM notes are not in the database schema yet. `DmNote` in `lib/types.ts` is the proposed shape.
- Notes use a plain text box for now. The rich-text editor comes next.
- Discord login needs the Discord provider turned on in Supabase, and this site's address added to its allowed redirect URLs.

## Deploy to Vercel

- Import the repo and set Root Directory to `apps/web`.
- Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as environment variables.
