import type { ReactNode } from "react";
import { bookStatusLabel, sessionStatusLabel } from "@/lib/format";
import type { BookStatus, MemberRole, SessionStatus } from "@/lib/types";

const chip =
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-semibold";

export function RoleBadge({ role }: { role: MemberRole }) {
  const style =
    role === "DM"
      ? "bg-oxblood text-parchment"
      : "bg-parchment-deep text-wood";
  const label = role === "DM" ? "DM" : role === "PLAYER" ? "Player" : "Viewer";
  return <span className={`${chip} ${style}`}>{label}</span>;
}

export function BookStatusChip({ status }: { status: BookStatus }) {
  const style: Record<BookStatus, string> = {
    ACTIVE: "bg-moss/20 text-moss",
    COMPLETED: "bg-gold/25 text-wood",
    HIATUS: "bg-clay/20 text-clay",
    ABANDONED: "bg-ink/10 text-ink-soft",
  };
  return (
    <span className={`${chip} ${style[status]}`}>
      {bookStatusLabel[status]}
    </span>
  );
}

export function SessionStatusChip({ status }: { status: SessionStatus }) {
  const style =
    status === "DONE"
      ? "bg-moss/20 text-moss"
      : status === "FAILED" || status === "CANCELLED"
        ? "bg-oxblood/15 text-oxblood"
        : status === "SCHEDULED"
          ? "bg-gold/25 text-wood"
          : "bg-clay/20 text-clay";
  return (
    <span className={`${chip} ${style}`}>{sessionStatusLabel[status]}</span>
  );
}

export function DmOnlyTag() {
  return (
    <span className={`${chip} bg-oxblood/15 text-oxblood`}>
      <span aria-hidden className="mr-1">
        🔒
      </span>
      DM only
    </span>
  );
}

export function SampleBanner() {
  return (
    <p className="border-b border-wood/20 bg-parchment-deep px-4 py-1.5 text-center text-base text-ink-soft">
      Showing sample campaigns. Real data arrives when the database is ready.
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-wood/40 px-6 py-10 text-center text-ink-soft">
      {children}
    </div>
  );
}
