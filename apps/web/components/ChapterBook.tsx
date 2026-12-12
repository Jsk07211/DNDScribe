"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { PageTag } from "@/lib/types";

export type ChapterPage = {
  id: string;
  tag: PageTag;
  title: string;
  content: ReactNode;
};

export const tagLabel: Record<PageTag, string> = {
  RECAP: "AI recap",
  DM_NOTES: "DM notes",
  QUOTES: "Quotes",
  LORE: "Lore",
  PARTY_NOTES: "Party notes",
  MY_NOTES: "My notes",
};

const tagColor: Record<PageTag, string> = {
  RECAP: "bg-wood text-parchment",
  DM_NOTES: "bg-oxblood text-parchment",
  QUOTES: "bg-gold text-wood-dark",
  LORE: "bg-moss text-parchment",
  PARTY_NOTES: "bg-clay text-parchment",
  MY_NOTES: "bg-ember text-parchment",
};

const TURN_MS = 500;

// Where the two paper pages sit on the open-book picture, in percent.
const LEFT = { left: "10%", top: "6%", width: "36.5%", height: "85%" };
const RIGHT = { left: "53.5%", top: "6%", width: "36.5%", height: "85%" };

function PageFace({
  page,
  number,
  total,
}: {
  page: ChapterPage | undefined;
  number: number;
  total: number;
}) {
  if (!page) {
    return (
      <div className="flex h-full items-center justify-center font-display text-clay">
        End of chapter
      </div>
    );
  }
  return (
    <article className="flex h-full flex-col" aria-label={page.title}>
      <header className="shrink-0 border-b border-wood/25 pb-2">
        <span
          className={`inline-block rounded-sm px-2 py-0.5 font-display text-xs font-semibold uppercase tracking-widest ${tagColor[page.tag]}`}
        >
          {tagLabel[page.tag]}
        </span>
        <h2 className="mt-1 text-xl font-semibold text-wood-dark">{page.title}</h2>
      </header>
      <div className="book-page min-h-0 flex-1 py-3 pr-1">{page.content}</div>
      <footer className="shrink-0 pt-1 text-center font-display text-sm text-ink-soft">
        {number} of {total}
      </footer>
    </article>
  );
}

function ArrowButton({
  direction,
  onClick,
  disabled,
}: {
  direction: "prev" | "next";
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direction === "prev" ? "Previous page" : "Next page"}
      className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-wood-dark px-3 font-display text-sm text-parchment sm:px-4 sm:text-base shadow transition hover:bg-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-35"
    >
      {direction === "prev" ? "← Back" : "Turn page →"}
    </button>
  );
}

export function ChapterBook({
  pages,
  mobileHeight = "h-[70vh]",
}: {
  pages: ChapterPage[];
  /** Height of a page on phones, as a Tailwind class. */
  mobileHeight?: string;
}) {
  const total = pages.length;
  const spreads = Math.ceil(total / 2);

  // Desktop: two pages at a time, with a turning leaf between spreads.
  const [spread, setSpread] = useState(0);
  const [turning, setTurning] = useState<"next" | "prev" | null>(null);
  const [faded, setFaded] = useState(false);

  // Phone: one page at a time in a sideways scroller.
  const scroller = useRef<HTMLDivElement>(null);
  const [mobilePage, setMobilePage] = useState(0);

  function goToSpread(target: number) {
    if (turning || target === spread || target < 0 || target >= spreads) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      setSpread(target);
      return;
    }
    setTurning(target > spread ? "next" : "prev");
    setFaded(true);
    setTimeout(() => {
      setSpread(target);
      setFaded(false);
    }, TURN_MS / 2);
    setTimeout(() => setTurning(null), TURN_MS);
  }

  function goToMobilePage(target: number) {
    const el = scroller.current;
    if (!el || target < 0 || target >= total) return;
    el.scrollTo({ left: target * el.clientWidth, behavior: "smooth" });
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const el = e.target as HTMLElement;
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") return;
    if (e.key === "ArrowRight") goToSpread(spread + 1);
    if (e.key === "ArrowLeft") goToSpread(spread - 1);
  }

  const leftIndex = spread * 2;
  const rightIndex = leftIndex + 1;
  const content = `transition-opacity duration-200 ${faded ? "opacity-0" : "opacity-100"}`;

  return (
    <div>
      {/* Bookmarks: jump straight to a tagged page. */}
      <nav aria-label="Pages in this chapter" className="mb-4 flex flex-wrap gap-2">
        {pages.map((page, i) => {
          const onDesktop = Math.floor(i / 2) === spread;
          const onMobile = i === mobilePage;
          return (
            <span key={page.id} className="contents">
              <button
                type="button"
                onClick={() => goToSpread(Math.floor(i / 2))}
                aria-current={onDesktop ? "page" : undefined}
                className={`hidden rounded-t-md border-b-4 px-3 py-1.5 font-display text-sm lg:inline-block ${
                  onDesktop
                    ? "border-oxblood bg-vellum text-oxblood"
                    : "border-transparent bg-parchment-deep text-ink-soft hover:text-oxblood"
                }`}
              >
                {tagLabel[page.tag]}
              </button>
              <button
                type="button"
                onClick={() => goToMobilePage(i)}
                aria-current={onMobile ? "page" : undefined}
                className={`rounded-t-md border-b-4 px-3 py-2 font-display text-sm lg:hidden ${
                  onMobile
                    ? "border-oxblood bg-vellum text-oxblood"
                    : "border-transparent bg-parchment-deep text-ink-soft"
                }`}
              >
                {tagLabel[page.tag]}
              </button>
            </span>
          );
        })}
      </nav>

      {/* Desktop spread */}
      <div className="hidden lg:block">
        <div
          role="group"
          aria-roledescription="book"
          aria-label="Chapter pages. Use the left and right arrow keys to turn pages."
          tabIndex={0}
          onKeyDown={onKeyDown}
          className="book-spread relative mx-auto w-full max-w-6xl rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          <div className="absolute" style={LEFT}>
            <div className={`h-full ${content}`}>
              <PageFace page={pages[leftIndex]} number={leftIndex + 1} total={total} />
            </div>
          </div>
          <div className="absolute" style={RIGHT}>
            <div className={`h-full ${content}`}>
              <PageFace page={pages[rightIndex]} number={rightIndex + 1} total={total} />
            </div>
          </div>
          {turning && (
            <div
              aria-hidden
              className={`leaf ${turning === "next" ? "leaf-next" : "leaf-prev"}`}
              style={{
                top: "2.5%",
                height: "92.5%",
                width: "43%",
                left: turning === "next" ? "50%" : "7%",
              }}
            />
          )}
        </div>
        <div className="mt-5 flex items-center justify-center gap-6">
          <ArrowButton
            direction="prev"
            onClick={() => goToSpread(spread - 1)}
            disabled={spread === 0}
          />
          <p aria-live="polite" className="font-display text-ink-soft">
            Pages {leftIndex + 1}
            {rightIndex < total ? ` and ${rightIndex + 1}` : ""} of {total}
          </p>
          <ArrowButton
            direction="next"
            onClick={() => goToSpread(spread + 1)}
            disabled={spread >= spreads - 1}
          />
        </div>
      </div>

      {/* Phone and tablet: swipe sideways, one page at a time */}
      <div className="lg:hidden">
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            setMobilePage(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex snap-x snap-mandatory gap-0 overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {pages.map((page, i) => (
            <div key={page.id} className="w-full min-w-0 shrink-0 snap-center px-0.5 pb-2">
              <div className={`paper-page ${mobileHeight} px-5 py-4`}>
                <PageFace page={page} number={i + 1} total={total} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <ArrowButton
            direction="prev"
            onClick={() => goToMobilePage(mobilePage - 1)}
            disabled={mobilePage === 0}
          />
          <p aria-live="polite" className="whitespace-nowrap font-display text-sm text-ink-soft">
            Page {mobilePage + 1} of {total}
          </p>
          <ArrowButton
            direction="next"
            onClick={() => goToMobilePage(mobilePage + 1)}
            disabled={mobilePage >= total - 1}
          />
        </div>
      </div>
    </div>
  );
}
