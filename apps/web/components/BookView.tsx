"use client";

import Link from "next/link";
import { useState } from "react";
import { getBook, lastPlayed, nextSession } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/format";
import { daysBetween, useToday } from "@/lib/useToday";
import { BookCover } from "./BookCover";
import {
  BookStatusChip,
  EmptyState,
  RoleBadge,
  SessionStatusChip,
} from "./ui";

const tabs = ["Chapters", "Story so far", "Lore", "Pages", "Party"] as const;
type Tab = (typeof tabs)[number];

export function BookView({ bookId }: { bookId: string }) {
  const book = getBook(bookId);
  const today = useToday();
  const [tab, setTab] = useState<Tab>("Chapters");

  if (!book) {
    return (
      <EmptyState>
        This Book isn&apos;t on your shelf.{" "}
        <Link href="/library" className="underline">
          Back to the Library
        </Link>
      </EmptyState>
    );
  }

  const last = lastPlayed(book);
  const next = nextSession(book);
  const lore = book.pages.filter((p) => p.type === "LORE");
  const freeform = book.pages.filter((p) => p.type === "FREEFORM");
  const told = book.sessions
    .filter((s) => s.recap)
    .sort((a, b) => a.sessionNumber - b.sessionNumber);

  return (
    <div className="book-paper space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <section className="flex flex-col gap-6 sm:flex-row">
        <BookCover book={book} className="w-40 shrink-0 self-start" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <RoleBadge role={book.viewerRole} />
            <BookStatusChip status={book.status} />
          </div>
          <h1 className="mt-2 text-4xl font-bold text-wood-dark">{book.title}</h1>
          <p className="mt-2 text-ink-soft">{book.description}</p>
          <dl className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            <div>
              <dt className="font-display text-sm uppercase tracking-widest text-oxblood">
                Last session
              </dt>
              <dd>
                {last
                  ? today === null
                    ? formatDate(last, book.timezone)
                    : `${daysBetween(last, today)} days ago`
                  : "Not played yet"}
              </dd>
            </div>
            <div>
              <dt className="font-display text-sm uppercase tracking-widest text-oxblood">
                Next session
              </dt>
              <dd>
                {next?.scheduledAt
                  ? formatDateTime(next.scheduledAt, book.timezone)
                  : "Not scheduled"}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <div role="tablist" aria-label="Book sections" className="flex flex-wrap gap-1 border-b-2 border-wood/25">
        {tabs.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-0.5 rounded-t-md border-2 border-b-0 px-4 py-2 font-display ${
              tab === t
                ? "border-wood/25 bg-vellum text-oxblood"
                : "border-transparent text-ink-soft hover:text-oxblood"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <section role="tabpanel" aria-label={tab}>
        {tab === "Chapters" &&
          (book.sessions.length === 0 ? (
            <EmptyState>No chapters yet. Schedule a session to start the story.</EmptyState>
          ) : (
            <ol className="space-y-3 border-l-2 border-clay/50 pl-6">
              {book.sessions.map((s) => {
                const when = s.startedAt ?? s.scheduledAt;
                return (
                  <li key={s.id} className="relative">
                    <span
                      aria-hidden
                      className="absolute -left-[1.95rem] top-5 h-3 w-3 rounded-full bg-oxblood ring-4 ring-parchment"
                    />
                    <Link
                      href={`/books/${book.id}/sessions/${s.id}`}
                      className="paper block px-5 py-4 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2 className="text-xl font-semibold text-wood-dark">
                          Chapter {s.sessionNumber}
                          {s.title ? `: ${s.title}` : ""}
                        </h2>
                        <SessionStatusChip status={s.status} />
                      </div>
                      {when && (
                        <p className="text-base text-ink-soft">
                          {formatDateTime(when, book.timezone)}
                        </p>
                      )}
                      {s.recap && <p className="mt-2">{s.recap.tldr}</p>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          ))}

        {tab === "Story so far" &&
          (told.length === 0 ? (
            <EmptyState>The story appears here as recaps are approved.</EmptyState>
          ) : (
            <div className="paper space-y-5 px-6 py-6">
              {told.map((s) => (
                <div key={s.id}>
                  <h2 className="text-lg font-semibold text-oxblood">
                    Chapter {s.sessionNumber}
                    {s.title ? `: ${s.title}` : ""}
                  </h2>
                  <p>{s.recap?.tldr}</p>
                </div>
              ))}
            </div>
          ))}

        {(tab === "Lore" || tab === "Pages") &&
          ((tab === "Lore" ? lore : freeform).length === 0 ? (
            <EmptyState>
              {tab === "Lore"
                ? "No lore yet. NPCs and places from recaps can live here."
                : "No pages yet. Add art, quotes, or anything else."}
            </EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {(tab === "Lore" ? lore : freeform).map((p) => (
                <li key={p.id} className="paper px-5 py-4">
                  <h2 className="text-xl font-semibold text-wood-dark">{p.title}</h2>
                  <p className="text-ink-soft">{p.summary}</p>
                  {p.tags.length > 0 && (
                    <p className="mt-2 text-sm font-semibold uppercase tracking-wider text-clay">
                      {p.tags.join(" · ")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ))}

        {tab === "Party" && (
          <ul className="grid gap-4 sm:grid-cols-2">
            {book.members.map((m) => (
              <li key={m.userId} className="paper flex items-center gap-4 px-5 py-4">
                <span
                  aria-hidden
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wood font-display text-xl text-gold"
                >
                  {(m.characterName ?? m.username).charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-wood-dark">
                    {m.characterName ?? m.username}
                  </p>
                  <p className="text-base text-ink-soft">
                    {m.characterName ? `Played by ${m.username}` : "Dungeon Master"}
                  </p>
                </div>
                <div className="ml-auto flex flex-col items-end gap-1">
                  <RoleBadge role={m.role} />
                  <span className="text-sm text-ink-soft">
                    {m.recordingConsent ? "OK to record" : "Not recorded"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
