import { sampleBooks } from "./sample-data";
import type { Book, Session } from "./types";

// One place for all data access. Today it serves sample data.
// When the Supabase tables exist, swap these bodies for supabase-js
// queries (RLS will already hide what the viewer should not see).

export function getLibrary(): Book[] {
  return sampleBooks;
}

export function getBook(bookId: string): Book | undefined {
  return sampleBooks.find((b) => b.id === bookId);
}

export function getSession(
  bookId: string,
  sessionId: string,
): { book: Book; session: Session } | undefined {
  const book = getBook(bookId);
  const session = book?.sessions.find((s) => s.id === sessionId);
  return book && session ? { book, session } : undefined;
}

export function lastPlayed(book: Book): string | undefined {
  return book.sessions.find((s) => s.startedAt)?.startedAt;
}

export function nextSession(book: Book): Session | undefined {
  return book.sessions.find((s) => s.status === "SCHEDULED" && s.scheduledAt);
}
