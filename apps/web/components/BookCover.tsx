import type { Book } from "@/lib/types";

const coverStyle: Record<Book["cover"], string> = {
  oxblood: "from-oxblood to-wood-dark",
  moss: "from-moss to-wood-dark",
  wood: "from-wood to-wood-dark",
  clay: "from-clay to-wood",
};

// A painted book cover. Swap for real cover art once uploads exist.
export function BookCover({
  book,
  className = "",
  compact = false,
}: {
  book: Pick<Book, "title" | "system" | "cover">;
  className?: string;
  /** Smaller type for narrow covers, such as the homepage shelf. */
  compact?: boolean;
}) {
  return (
    <div
      className={`relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-r-lg rounded-l-sm bg-gradient-to-br ${coverStyle[book.cover]} ${compact ? "p-2.5" : "p-4"} text-parchment shadow-lg ${className}`}
    >
      {/* Spine */}
      <div aria-hidden className="absolute inset-y-0 left-0 w-3 bg-black/25" />
      <div aria-hidden className="absolute inset-2 left-5 rounded border border-gold/50" />
      <p
        className={`relative pl-3 font-display uppercase tracking-widest text-gold ${compact ? "text-xs" : "text-sm"}`}
      >
        {book.system}
      </p>
      <p
        className={`relative pl-3 font-display font-bold leading-tight ${
          compact ? "text-xs sm:text-base" : "text-2xl"
        }`}
      >
        {book.title}
      </p>
    </div>
  );
}
