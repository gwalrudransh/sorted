// Shared types for everything Sorted tracks.

export const ITEM_KINDS = [
  "deadline",
  "task",
  "bill",
  "appointment",
  "reply",
  "promise",
  "job",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export type Confidence = "high" | "medium" | "low";

export const JOB_STAGES = ["applied", "assessment", "interview", "offer", "rejected"] as const;
export type JobStage = (typeof JOB_STAGES)[number];

/** Something the AI found in a source, before the user approves it. */
export interface ExtractedItem {
  kind: ItemKind;
  title: string;
  /** ISO date (YYYY-MM-DD) or full ISO datetime. Null when no date was found. */
  due: string | null;
  /** True when the due value includes a time of day. */
  hasTime: boolean;
  confidence: Confidence;
  /** Exact sentence from the source the item came from, shown to the user. */
  sourceQuote: string;
  /** Only for job items. */
  company?: string | null;
  role?: string | null;
  jobStage?: JobStage | null;
  /** Only for bills. */
  amount?: string | null;
  /** Short note when the date is unclear, e.g. "“next Friday” assumed 18 Dec". */
  note?: string | null;
}

export type SourceType = "email" | "pdf" | "note" | "message";

export interface ExtractionResult {
  items: ExtractedItem[];
  /** Which engine produced the result. */
  engine: "gemini" | "rules";
  /** One-line summary of the source. */
  summary: string;
  /** Set when the text looked like a prompt-injection attempt. */
  security?: { suspicious: boolean; reasons: string[] };
}

export type ItemStatus = "suggested" | "active" | "done" | "dismissed";

/** An item as stored and shown in the app. */
export interface Item extends ExtractedItem {
  id: string;
  status: ItemStatus;
  sourceId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface Source {
  id: string;
  type: SourceType;
  title: string;
  content: string;
  summary: string | null;
  fileName: string | null;
  createdAt: string;
}
