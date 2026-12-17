"use client";

import Link from "next/link";
import { useState } from "react";
import { BookCover } from "@/components/BookCover";
import { ChapterBook, type ChapterPage } from "@/components/ChapterBook";
import { getLibrary } from "@/lib/data";

/* Library: a shelf of Books that lift when you point at them. */
export function ShelfDemo() {
  const books = getLibrary();
  return (
    <div>
      <ul className="flex items-end justify-center gap-2 px-2 sm:gap-4">
        {books.map((book, i) => (
          <li key={book.id} className="min-w-0 max-w-44 flex-1">
            <Link
              href={`/books/${book.id}`}
              aria-label={`Open ${book.title}`}
              className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oxblood"
            >
              <BookCover
                book={book}
                compact
                className={`origin-bottom transition duration-300 group-hover:-translate-y-4 group-hover:rotate-0 group-hover:shadow-2xl group-focus-visible:-translate-y-4 ${
                  i % 2 === 0 ? "-rotate-2" : "rotate-2"
                }`}
              />
            </Link>
          </li>
        ))}
      </ul>
      {/* The shelf board */}
      <div aria-hidden className="mt-1 h-4 rounded-sm bg-gradient-to-b from-wood to-wood-dark shadow-lg" />
      <p className="mt-3 text-center text-base text-ink-soft">
        Pick a Book to open it.
      </p>
    </div>
  );
}

/* Chapters: the real page-turning book, with a short sample chapter. */
const demoPages: ChapterPage[] = [
  {
    id: "demo-recap",
    tag: "RECAP",
    title: "The AI's telling",
    content: (
      <p className="text-lg leading-relaxed">
        The party fought off ash wolves at the Gilded Kettle, and Pip picked the
        wagon&apos;s first lock. Inside was a second, older lock, and a voice asking
        politely to be let out.
      </p>
    ),
  },
  {
    id: "demo-dm",
    tag: "DM_NOTES",
    title: "The DM's telling",
    content: (
      <p className="text-lg leading-relaxed">
        The Voice was meant to stay quiet until the bridge, but Pip rolled a 19
        and earned it. Bring index cards for the toll riddle.
      </p>
    ),
  },
  {
    id: "demo-quotes",
    tag: "QUOTES",
    title: "Said at the table",
    content: (
      <blockquote className="border-l-4 border-gold pl-3 text-lg italic">
        “I check the door for traps. Then I check the traps for doors.”
        <footer className="text-sm not-italic text-ink-soft">Thorn</footer>
      </blockquote>
    ),
  },
  {
    id: "demo-party",
    tag: "PARTY_NOTES",
    title: "From the party",
    content: (
      <p className="text-lg leading-relaxed">
        <span className="font-semibold text-wood-dark">Sister Wren:</span> I kept
        the wolf-tooth charm. I want to ask the Voice one question next session.
      </p>
    ),
  },
];

export function BookDemo() {
  return <ChapterBook pages={demoPages} mobileHeight="h-80" />;
}

/* Recaps: flip between the raw transcript and the finished recap. */
const transcript = [
  { time: "01:14:32", who: "Thorn", color: "text-gold", line: "I check the door for traps." },
  { time: "01:14:40", who: "Sister Wren", color: "text-[#e2a98c]", line: "We are not opening the talking box before breakfast." },
  { time: "01:15:02", who: "Pip", color: "text-[#b9c48f]", line: "Too late. It's open. There's another lock." },
];

export function RecapDemo() {
  const [view, setView] = useState<"transcript" | "recap">("transcript");
  return (
    <div className="rounded-lg border border-parchment/25 bg-black/25 p-4 sm:p-6">
      <div role="tablist" aria-label="Recap demo" className="flex gap-2">
        {(["transcript", "recap"] as const).map((v) => (
          <button
            key={v}
            role="tab"
            type="button"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`min-h-11 flex-1 rounded-md px-4 font-display font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
              view === v
                ? "bg-gold text-wood-dark"
                : "bg-parchment/10 text-parchment hover:bg-parchment/20"
            }`}
          >
            {v === "transcript" ? "1. What was said" : "2. The recap"}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-4 min-h-52">
        {view === "transcript" ? (
          <ul className="space-y-3">
            {transcript.map((t) => (
              <li key={t.time} className="flex gap-3">
                <span className="shrink-0 font-mono text-xs leading-7 text-parchment/60">
                  {t.time}
                </span>
                <p>
                  <span className={`font-semibold ${t.color}`}>{t.who}:</span> {t.line}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="demo-pop rounded-md bg-vellum px-5 py-4 text-ink">
            <p className="font-display text-sm uppercase tracking-widest text-oxblood">
              TL;DR
            </p>
            <p className="mt-1 text-lg">
              Pip opened the wagon&apos;s first lock and found a second, older one.
              Something inside asked to be let out.
            </p>
            <p className="mt-3 font-display text-sm uppercase tracking-widest text-oxblood">
              Best quote
            </p>
            <p className="mt-1 italic">
              “We are not opening the talking box before breakfast.”
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* Scheduling: a poll you can vote in. */
const nights = [
  { id: "fri", label: "Fri 7:00 PM", yes: 3 },
  { id: "sat", label: "Sat 2:00 PM", yes: 2 },
  { id: "sun", label: "Sun 6:00 PM", yes: 1 },
];
const PARTY_SIZE = 5;

export function PollDemo() {
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const tallies = nights.map((n) => ({ ...n, total: n.yes + (mine[n.id] ? 1 : 0) }));
  const best = tallies.reduce((a, b) => (b.total > a.total ? b : a));

  return (
    <div className="paper px-5 py-5 sm:px-7 sm:py-6">
      <p className="font-display text-sm uppercase tracking-widest text-oxblood">
        When can everyone play?
      </p>
      <ul className="mt-3 space-y-3">
        {tallies.map((n) => {
          const voted = Boolean(mine[n.id]);
          return (
            <li key={n.id}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-pressed={voted}
                  onClick={() => setMine((m) => ({ ...m, [n.id]: !voted }))}
                  className={`min-h-11 w-24 shrink-0 rounded-md border-2 font-display font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                    voted
                      ? "border-moss bg-moss text-parchment"
                      : "border-wood/40 bg-vellum text-wood hover:border-moss"
                  }`}
                >
                  {voted ? "✓ I'm in" : "I'm in"}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-wood-dark">{n.label}</span>
                    <span className="text-base text-ink-soft">
                      {n.total} of {PARTY_SIZE}
                    </span>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-parchment-deep">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        n.id === best.id ? "bg-oxblood" : "bg-clay"
                      }`}
                      style={{ width: `${(n.total / PARTY_SIZE) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="mt-4 rounded-md bg-parchment-deep px-3 py-2">
        Best night so far: <span className="font-semibold text-oxblood">{best.label}</span>
      </p>
    </div>
  );
}
