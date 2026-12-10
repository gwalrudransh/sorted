import { ITEM_KINDS, JOB_STAGES, type ExtractedItem, type ItemKind, type JobStage } from "@/lib/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

/**
 * Never trust model output blindly: drop malformed items, clamp lengths,
 * and lower confidence when the quoted sentence is not really in the source.
 */
export function sanitizeItems(input: unknown, source: string): ExtractedItem[] {
  if (!Array.isArray(input)) return [];
  const normalizedSource = normalize(source);
  const out: ExtractedItem[] = [];
  for (const r of input) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (!ITEM_KINDS.includes(o.kind as ItemKind)) continue;
    const title = str(o.title, 120);
    if (!title) continue;
    const due = typeof o.due === "string" && DATE_RE.test(o.due) ? o.due : null;
    let confidence = (["high", "medium", "low"] as const).includes(o.confidence as "high")
      ? (o.confidence as "high" | "medium" | "low")
      : "medium";
    const sourceQuote = str(o.sourceQuote, 300) ?? "";
    let note = str(o.note, 160);
    if (sourceQuote && !normalizedSource.includes(normalize(sourceQuote).slice(0, 60))) {
      confidence = "low";
      note = note ?? "Couldn't match this to the original text. Please check.";
    }
    if (!due && confidence === "high") confidence = "medium";
    out.push({
      kind: o.kind as ItemKind,
      title,
      due,
      hasTime: Boolean(due && due.includes("T")),
      confidence,
      sourceQuote,
      company: str(o.company, 80),
      role: str(o.role, 80),
      jobStage: JOB_STAGES.includes(o.jobStage as JobStage) ? (o.jobStage as JobStage) : null,
      amount: str(o.amount, 40),
      note,
    });
  }
  return out.slice(0, 25);
}

function str(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function normalize(s: string) {
  return s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
}
