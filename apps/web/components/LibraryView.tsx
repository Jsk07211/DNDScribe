"use client";

import Link from "next/link";
import { useState } from "react";
import { getLibrary, lastPlayed, nextSession } from "@/lib/data";
import { bookStatusLabel, formatDate, formatDateTime } from "@/lib/format";
import type { BookStatus, MemberRole } from "@/lib/types";
import { daysBetween, useToday } from "@/lib/useToday";
import { BookCover } from "./BookCover";
import { BookStatusChip, EmptyState, RoleBadge } from "./ui";

const statuses: BookStatus[] = ["ACTIVE", "COMPLETED", "HIATUS", "ABANDONED"];

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-base transition ${
        active
          ? "border-oxblood bg-oxblood text-parchment"
          : "border-wood/30 bg-vellum text-wood hover:border-oxblood"
      }`}
    >
      {children}
    </button>
  );
}

export function LibraryView() {
  const books = getLibrary();
  const today = useToday();
  const [status, setStatus] = useState<BookStatus | "ALL">("ALL");
  const [role, setRole] = useState<MemberRole | "ALL">("ALL");

  const shown = books.filter(
    (b) =>
      (status === "ALL" || b.status === status) &&
      (role === "ALL" || b.viewerRole === role),
  );

  const upcoming = books
    .flatMap((b) => {
      const s = nextSession(b);
      return s?.scheduledAt ? [{ book: b, session: s, at: s.scheduledAt }] : [];
    })
    .sort((a, b) => a.at.localeCompare(b.at))[0];

  const toReview = books.filter(
    (b) => b.viewerRole === "DM" && b.sessions.some((s) => s.status === "REVIEW"),
  ).length;

  return (
    <div className="space-y-8">
      <section aria-label="At a glance" className="grid gap-4 sm:grid-cols-2">
        <div className="paper px-5 py-4">
          <p className="font-display text-sm uppercase tracking-widest text-oxblood">
            Next session
          </p>
          {upcoming ? (
            <p className="mt-1">
              <Link
                href={`/books/${upcoming.book.id}/sessions/${upcoming.session.id}`}
                className="font-semibold underline decoration-clay underline-offset-4 hover:text-oxblood"
              >
                {upcoming.book.title}
              </Link>
              <br />
              {formatDateTime(upcoming.at, upcoming.book.timezone)}
            </p>
          ) : (
            <p className="mt-1 text-ink-soft">Nothing scheduled yet.</p>
          )}
        </div>
        <div className="paper px-5 py-4">
          <p className="font-display text-sm uppercase tracking-widest text-oxblood">
            Recaps to review
          </p>
          <p className="mt-1">
            {toReview === 0
              ? "You're all caught up."
              : `${toReview} waiting for you.`}
          </p>
        </div>
      </section>

      <section>
        <div
          className="relative overflow-hidden rounded-lg bg-wood-dark bg-cover bg-center shadow-lg"
          style={{ backgroundImage: "url(/library/bookshelf.jpg)" }}
        >
          <div className="flex min-h-56 flex-wrap items-end justify-between gap-4 bg-gradient-to-t from-wood-dark/95 via-wood-dark/55 to-wood-dark/20 px-6 pb-5 pt-28">
            <h1 className="text-4xl font-bold text-parchment drop-shadow-md sm:text-5xl">
              Your Library
            </h1>
            <button
              type="button"
              disabled
              title="Available once the database is connected"
              className="rounded-md bg-oxblood px-4 py-2 font-display font-semibold text-parchment shadow disabled:opacity-70"
            >
              + New Book
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
            <span className="w-16 text-base text-ink-soft">Status</span>
            <FilterButton active={status === "ALL"} onClick={() => setStatus("ALL")}>
              All
            </FilterButton>
            {statuses.map((s) => (
              <FilterButton key={s} active={status === s} onClick={() => setStatus(s)}>
                {bookStatusLabel[s]}
              </FilterButton>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by role">
            <span className="w-16 text-base text-ink-soft">Role</span>
            <FilterButton active={role === "ALL"} onClick={() => setRole("ALL")}>
              All
            </FilterButton>
            <FilterButton active={role === "DM"} onClick={() => setRole("DM")}>
              DM
            </FilterButton>
            <FilterButton active={role === "PLAYER"} onClick={() => setRole("PLAYER")}>
              Player
            </FilterButton>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="mt-6">
            <EmptyState>No Books match these filters. Try clearing one.</EmptyState>
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((book) => {
              const last = lastPlayed(book);
              return (
                <li key={book.id}>
                  <Link href={`/books/${book.id}`} className="group block">
                    <BookCover
                      book={book}
                      className="transition group-hover:-translate-y-1 group-hover:shadow-xl"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <RoleBadge role={book.viewerRole} />
                      <BookStatusChip status={book.status} />
                    </div>
                    <p className="mt-2 text-base text-ink-soft">
                      {last
                        ? today === null
                          ? `Last played ${formatDate(last, book.timezone)}`
                          : `Last played ${daysBetween(last, today)} days ago`
                        : "No sessions yet"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
