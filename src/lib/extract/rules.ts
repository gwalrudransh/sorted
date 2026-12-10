import * as chrono from "chrono-node";
import type { ExtractedItem, ExtractionResult, ItemKind, JobStage } from "@/lib/types";

/**
 * Keyword + date-parser extractor. Used when no AI key is configured
 * (and for the public demo), so the app always works offline and for free.
 * It is deliberately conservative: everything it finds is "medium" or "low" confidence.
 */
export function extractWithRules(text: string, today: string): ExtractionResult {
  const ref = new Date(`${today}T09:00:00`);
  const sentences = splitSentences(text);
  const items: ExtractedItem[] = [];
  const seen = new Set<string>();

  for (const s of sentences) {
    const kind = classify(s);
    if (!kind) continue;
    const parsed = chrono
      .parse(s, ref, { forwardDate: true })
      .find((r) => !/^(now|today|right now)$/i.test(r.text.trim()));
    if (!parsed && kind !== "job" && kind !== "reply" && kind !== "promise") continue;

    let due: string | null = null;
    let hasTime = false;
    if (parsed) {
      const d = parsed.start.date();
      hasTime = parsed.start.isCertain("hour");
      due = hasTime ? `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` : ymd(d);
    }
    const relative = parsed ? /\b(next|this|tomorrow|today|in \d+|within)\b/i.test(parsed.text) : false;
    const title = makeTitle(kind, s);
    const key = `${kind}:${title}:${due}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const job = kind === "job" ? jobInfo(s) : null;
    items.push({
      kind,
      title,
      due,
      hasTime,
      confidence: parsed && !relative ? "medium" : "low",
      sourceQuote: s.slice(0, 300),
      amount: kind === "bill" ? (s.match(/(₹|rs\.?|inr|\$|€|£)\s?[\d,]+(\.\d+)?/i)?.[0] ?? null) : null,
      company: job?.company ?? null,
      role: null,
      jobStage: job?.stage ?? null,
      note: relative && parsed ? `“${parsed.text}” read as ${due}. Please check.` : null,
    });
  }
  return {
    engine: "rules",
    summary: sentences[0]?.slice(0, 140) ?? "",
    items: items.slice(0, 15),
  };
}

const RULES: [ItemKind, RegExp][] = [
  ["job", /\b(application|applied|applying|interview|offer letter|shortlisted|assessment|recruit|hiring|position|internship)\b/i],
  ["bill", /(₹|\brs\.?\s?\d|\binr\b|\bbill\b|\bpayment\b|\bpay\b|\bdue amount\b|\brecharge\b|\binvoice\b|\bfee\b|\brenew)/i],
  ["appointment", /\b(appointment|meeting|call at|visit|check-?up|session|scheduled for|see you)\b/i],
  ["promise", /\b(i('|’)ll|i will|i promise|i can send|will get back)\b/i],
  ["reply", /\b(please (reply|confirm|respond|let me know)|let me know|get back to me|awaiting your|waiting for your)\b/i],
  ["deadline", /\b(deadline|due|before|by|last date|submit|submission|no later than|expires?|closing)\b/i],
  ["task", /\b(please|remember to|don('|’)t forget|need to|must|required to|make sure)\b/i],
];

function classify(s: string): ItemKind | null {
  for (const [k, re] of RULES) if (re.test(s)) return k;
  return null;
}

const PASSIVE: Record<string, string> = {
  submitted: "Submit", paid: "Pay", completed: "Complete", renewed: "Renew",
  returned: "Return", uploaded: "Upload", signed: "Sign", filled: "Fill",
};

function makeTitle(kind: ItemKind, s: string): string {
  const clean = s
    .replace(/\s+/g, " ")
    .replace(/^(dear|hi|hello|hey)\b[^,]{0,30},\s*/i, "")
    .replace(/^(reminder|note|fyi|important)\s*:\s*/i, "")
    .trim();
  const passive = clean.match(
    /(?:your |the )?([\w\s-]{3,50}?) (?:must|should|has to|needs to|is to) be (submitted|paid|completed|renewed|returned|uploaded|signed|filled)/i,
  );
  if (passive) return cap(`${PASSIVE[passive[2].toLowerCase()]} ${passive[1].replace(/^(your|the)\s+/i, "")}`);
  if (kind === "job") {
    const role = clean.match(/\b(?:for|to) the ([\w\s/-]{3,40}?) (?:position|role|internship|opening)/i)?.[1];
    const company = clean.match(/\bat ([A-Z][\w&-]*(?:\s[A-Z][\w&-]*){0,2})/)?.[1];
    if (/assessment|test/i.test(clean)) return cap("Online assessment" + (company ? ` at ${company}` : ""));
    if (/interview/i.test(clean)) return cap("Interview" + (company ? ` at ${company}` : ""));
    if (role || company) return cap(`Applied: ${role ?? "role"}${company ? ` at ${company}` : ""}`);
  }
  const action = clean.match(
    /\b(submit|pay|send|complete|register|renew|reply to|return|attend|upload|book|confirm|apply for|bring|collect|fill)\b[^.,;!?]{3,60}/i,
  );
  let t = action ? action[0] : clean;
  t = t.replace(/\b(before|by|on|until|no later than)\b.*$/i, "").trim();
  if (kind === "reply" && !action) t = "Reply: " + clip(clean, 55);
  if (kind === "job" && !action) t = "Job update: " + clip(clean, 50);
  if (kind === "promise" && !action) t = "Promise: " + clip(clean, 55);
  return cap(t.replace(/[.!?]+$/, ""));
}

function clip(s: string, n: number) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(" ") > 20 ? cut.lastIndexOf(" ") : n) + "…";
}

function cap(t: string) {
  t = t.trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 70 ? clip(t, 70) : t;
}

function jobInfo(s: string): { stage: JobStage; company: string | null } {
  const stage: JobStage = /offer/i.test(s)
    ? "offer"
    : /interview/i.test(s)
      ? "interview"
      : /assessment|test|challenge/i.test(s)
        ? "assessment"
        : /regret|unfortunately|not (be )?moving forward/i.test(s)
          ? "rejected"
          : "applied";
  const company = s.match(/\b(?:at|from|with|joining)\s+([A-Z][\w&-]*(?:\s[A-Z][\w&-]*){0,2})/)?.[1] ?? null;
  return { stage, company };
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n{1,}/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8 && s.length < 600);
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
