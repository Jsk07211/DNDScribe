"use client";

import Link from "next/link";
import { useState } from "react";
import { getSession } from "@/lib/data";
import { formatDateTime, formatTimestamp } from "@/lib/format";
import { SAMPLE_VIEWER_ID } from "@/lib/sample-data";
import type { Book, Contribution } from "@/lib/types";
import { ChapterBook, type ChapterPage } from "./ChapterBook";
import { DmOnlyTag, EmptyState, SessionStatusChip } from "./ui";

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mt-3 font-display text-sm font-semibold uppercase tracking-wider text-oxblood first:mt-0">
      {children}
    </h3>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="italic text-ink-soft">{children}</p>;
}

function NameList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <Heading>{label}</Heading>
      <ul className="list-disc space-y-0.5 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  );
}

function authorLabel(book: Book, authorId: string | null) {
  const m = book.members.find((x) => x.userId === authorId);
  if (!m) return "Former member";
  return m.characterName ? `${m.characterName} (${m.username})` : m.username;
}

export function SessionView({
  bookId,
  sessionId,
}: {
  bookId: string;
  sessionId: string;
}) {
  const found = getSession(bookId, sessionId);
  const [added, setAdded] = useState<Contribution[]>([]);
  const [draft, setDraft] = useState("");
  const [dmOnly, setDmOnly] = useState(false);
  // DM's per-note sharing choices, kept on this page in sample mode.
  const [shared, setShared] = useState<Record<string, boolean>>({});

  if (!found) {
    return (
      <EmptyState>
        We couldn&apos;t find that chapter.{" "}
        <Link href="/library" className="underline">
          Back to the Library
        </Link>
      </EmptyState>
    );
  }

  const { book, session } = found;
  const isDm = book.viewerRole === "DM";
  const when = session.startedAt ?? session.scheduledAt;
  const recap = session.recap;

  const ordered = [...book.sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
  const at = ordered.findIndex((s) => s.id === session.id);
  const previous = ordered[at - 1];
  const next = ordered[at + 1];

  // The database (RLS) will do this filtering for real. Mirrored here for sample data.
  const contributions = [...session.contributions, ...added].filter(
    (c) =>
      isDm ||
      c.authorId === SAMPLE_VIEWER_ID ||
      (c.visibility === "ALL" && !c.hiddenByDm),
  );
  const dmNotes = session.dmNotes
    .map((n) => ({ ...n, revealed: shared[n.id] ?? n.revealed }))
    .filter((n) => isDm || n.revealed);

  function addToSession() {
    const text = draft.trim();
    if (!text) return;
    setAdded((list) => [
      ...list,
      {
        id: `local-${list.length + 1}`,
        authorId: SAMPLE_VIEWER_ID,
        text,
        visibility: dmOnly ? "DM_ONLY" : "ALL",
        hiddenByDm: false,
        createdAt: new Date().toISOString(),
      },
    ]);
    setDraft("");
    setDmOnly(false);
  }

  const pages: ChapterPage[] = [
    {
      id: "recap",
      tag: "RECAP",
      title: "The AI's telling",
      content: recap ? (
        <>
          <p className="text-lg leading-relaxed">{recap.tldr}</p>
          <Heading>Key events</Heading>
          <ol className="space-y-1">
            {recap.keyEvents.map((e) => (
              <li key={e.timestampMs} className="flex gap-3">
                <span className="shrink-0 font-mono text-xs leading-6 text-clay">
                  {formatTimestamp(e.timestampMs)}
                </span>
                <span>{e.text}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <Quiet>
          {session.status === "SCHEDULED"
            ? "This chapter hasn't been played yet. The recap is written after the session."
            : "Recap coming soon."}
        </Quiet>
      ),
    },
    {
      id: "dm",
      tag: "DM_NOTES",
      title: "The DM's telling",
      content:
        dmNotes.length === 0 ? (
          <Quiet>
            {isDm
              ? "Add your notes so the party hears your side of the tale."
              : "The DM hasn't added notes for this chapter yet."}
          </Quiet>
        ) : (
          <ul className="space-y-3">
            {dmNotes.map((n) => (
              <li
                key={n.id}
                className={n.revealed ? "" : "dm-only rounded-md px-3 py-2"}
              >
                <p>{n.text}</p>
                {isDm && (
                  <label className="mt-1.5 flex min-h-8 cursor-pointer items-center gap-2 text-sm text-ink-soft">
                    <input
                      type="checkbox"
                      role="switch"
                      checked={n.revealed}
                      onChange={(e) =>
                        setShared((s) => ({ ...s, [n.id]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-oxblood"
                    />
                    {n.revealed ? "Shared with the party" : "DM only"}
                    {!n.revealed && (
                      <span aria-hidden>🔒</span>
                    )}
                  </label>
                )}
              </li>
            ))}
          </ul>
        ),
    },
  ];

  if (recap) {
    pages.push(
      {
        id: "quotes",
        tag: "QUOTES",
        title: "Said at the table",
        content: (
          <>
            <ul className="space-y-3">
              {recap.quotes.map((q) => (
                <li key={q.timestampMs}>
                  <blockquote className="border-l-4 border-gold pl-3 italic">
                    “{q.text}”
                    <footer className="text-sm not-italic text-ink-soft">
                      {q.speakerLabel}
                    </footer>
                  </blockquote>
                </li>
              ))}
            </ul>
            <Heading>What the AI thought</Heading>
            <p>{recap.aiTake}</p>
          </>
        ),
      },
      {
        id: "lore",
        tag: "LORE",
        title: "People, places, and loose ends",
        content: (
          <>
            <NameList label="NPCs" items={recap.npcs} />
            <NameList label="Places" items={recap.places} />
            <NameList label="Loot" items={recap.loot} />
            <NameList label="Open threads" items={recap.openThreads} />
          </>
        ),
      },
    );
  }

  pages.push(
    {
      id: "party",
      tag: "PARTY_NOTES",
      title: "From the party",
      content:
        contributions.length === 0 ? (
          <Quiet>No notes yet. Write yours on the next page.</Quiet>
        ) : (
          <ul className="space-y-3">
            {contributions.map((c) => (
              <li
                key={c.id}
                className={
                  c.visibility === "DM_ONLY" ? "dm-only rounded-md px-3 py-2" : ""
                }
              >
                <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                  <span className="font-semibold text-wood-dark">
                    {authorLabel(book, c.authorId)}
                  </span>
                  <span>{formatDateTime(c.createdAt, book.timezone)}</span>
                  {c.editedAt && <span>edited</span>}
                  {c.visibility === "DM_ONLY" && <DmOnlyTag />}
                </p>
                <p>{c.text}</p>
              </li>
            ))}
          </ul>
        ),
    },
    {
      id: "mine",
      tag: "MY_NOTES",
      title: "My notes",
      content: (
        <div className="flex h-full flex-col">
          <p className="text-sm text-ink-soft">Private until you add them.</p>
          <textarea
            aria-label="My notes for this chapter"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="What do you want to remember?"
            className="mt-2 min-h-28 w-full flex-1 resize-none rounded-md border border-wood/30 bg-white/50 px-3 py-2 focus-visible:outline-2 focus-visible:outline-gold"
          />
          <label className="mt-2 flex min-h-8 items-center gap-2">
            <input
              type="checkbox"
              checked={dmOnly}
              onChange={(e) => setDmOnly(e.target.checked)}
              className="h-4 w-4 accent-oxblood"
            />
            DM only
          </label>
          <button
            type="button"
            onClick={addToSession}
            disabled={draft.trim() === ""}
            className="mt-2 min-h-11 w-full rounded-md bg-oxblood px-4 py-2 font-display font-semibold text-parchment shadow hover:bg-ember disabled:opacity-50"
          >
            Add to chapter
          </button>
          <p className="mt-1.5 text-xs text-ink-soft">
            Sample mode: notes stay here until the database is connected.
          </p>
        </div>
      ),
    },
  );

  return (
    <div className="space-y-6">
      <header>
        <Link
          href={`/books/${book.id}`}
          className="text-base text-ink-soft underline decoration-clay underline-offset-4 hover:text-oxblood"
        >
          ← {book.title}
        </Link>
        <p className="mt-2 font-display text-sm uppercase tracking-[0.25em] text-oxblood">
          Chapter {session.sessionNumber}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold text-wood-dark sm:text-4xl">
            {session.title ?? `Session ${session.sessionNumber}`}
          </h1>
          <SessionStatusChip status={session.status} />
        </div>
        {when && (
          <p className="text-ink-soft">{formatDateTime(when, book.timezone)}</p>
        )}
      </header>

      <ChapterBook pages={pages} />

      <nav
        aria-label="Chapters"
        className="flex flex-wrap justify-between gap-3 border-t border-wood/20 pt-4"
      >
        {previous ? (
          <Link
            href={`/books/${book.id}/sessions/${previous.id}`}
            className="underline decoration-clay underline-offset-4 hover:text-oxblood"
          >
            ← Chapter {previous.sessionNumber}
            {previous.title ? `: ${previous.title}` : ""}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/books/${book.id}/sessions/${next.id}`}
            className="underline decoration-clay underline-offset-4 hover:text-oxblood"
          >
            Chapter {next.sessionNumber}
            {next.title ? `: ${next.title}` : ""} →
          </Link>
        )}
      </nav>
    </div>
  );
}
