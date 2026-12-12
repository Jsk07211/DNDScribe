import type { BookStatus, SessionStatus } from "./types";

// Always format in the Book's timezone so server and browser agree.
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatTimestamp(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export const bookStatusLabel: Record<BookStatus, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  HIATUS: "On hiatus",
  ABANDONED: "Abandoned",
};

export const sessionStatusLabel: Record<SessionStatus, string> = {
  SCHEDULED: "Scheduled",
  RECORDING: "Recording",
  UPLOADED: "Uploaded",
  PROCESSING: "Processing",
  REVIEW: "In review",
  DONE: "Done",
  CANCELLED: "Cancelled",
  FAILED: "Failed",
};
