// Shapes follow docs/IMPLEMENTATION_DETAILS.md (section 4 and 7.2).
// Replace with generated types from packages/shared once migrations exist.

export type BookStatus = "ACTIVE" | "COMPLETED" | "HIATUS" | "ABANDONED";
export type MemberRole = "DM" | "PLAYER" | "VIEWER";
export type SessionStatus =
  | "SCHEDULED"
  | "RECORDING"
  | "UPLOADED"
  | "PROCESSING"
  | "REVIEW"
  | "DONE"
  | "CANCELLED"
  | "FAILED";

export type Member = {
  userId: string;
  username: string;
  characterName?: string;
  role: MemberRole;
  recordingConsent: boolean;
};

export type RecapContent = {
  tldr: string;
  keyEvents: { timestampMs: number; text: string }[];
  quotes: { speakerLabel: string; text: string; timestampMs: number }[];
  npcs: string[];
  places: string[];
  loot: string[];
  openThreads: string[];
  aiTake: string;
};

// Not in the schema yet. Proposed so DM notes can sit beside the AI recap.
export type DmNote = {
  id: string;
  text: string;
  revealed: boolean; // false = only DMs can see it
};

export type Contribution = {
  id: string;
  authorId: string | null; // null = "Former member"
  text: string;
  visibility: "ALL" | "DM_ONLY";
  hiddenByDm: boolean;
  createdAt: string;
  editedAt?: string;
};

export type Session = {
  id: string;
  sessionNumber: number;
  title?: string;
  status: SessionStatus;
  scheduledAt?: string;
  startedAt?: string;
  recap?: RecapContent; // present only when approved, or when the viewer is a DM
  dmNotes: DmNote[];
  contributions: Contribution[];
};

export type LorePage = {
  id: string;
  type: "LORE" | "FREEFORM";
  title: string;
  summary: string;
  tags: string[];
};

export type Book = {
  id: string;
  title: string;
  description: string;
  system: string;
  status: BookStatus;
  timezone: string;
  cover: "oxblood" | "moss" | "wood" | "clay";
  viewerRole: MemberRole;
  members: Member[];
  sessions: Session[];
  pages: LorePage[];
};

// Every page inside a chapter carries one tag, which sets its label and colour.
export type PageTag =
  | "RECAP"
  | "DM_NOTES"
  | "QUOTES"
  | "LORE"
  | "PARTY_NOTES"
  | "MY_NOTES";
