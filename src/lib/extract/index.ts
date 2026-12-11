import { guard } from "@/lib/ai/guard";
import type { ExtractionResult } from "@/lib/types";
import { extractWithGemini } from "./gemini";
import { extractWithRules } from "./rules";

export interface ExtractOptions {
  sourceType: string;
  /** User's local date, YYYY-MM-DD. */
  today: string;
  timezone: string;
}

/** Cleans and screens the text, extracts with Gemini (rules fallback), then lowers trust if the source looks hostile. */
export async function extract(rawText: string, opts: ExtractOptions): Promise<ExtractionResult> {
  const g = guard(rawText);
  const text = g.text;
  let result: ExtractionResult | null = null;
  if (process.env.GEMINI_API_KEY) {
    try {
      result = await extractWithGemini(text, opts.sourceType, opts.today, opts.timezone);
    } catch (err) {
      console.error("[extract] Gemini failed, using rules fallback:", err);
    }
  }
  result ??= extractWithRules(text, opts.today);
  if (g.suspicious) {
    result.items = result.items.map((i) => ({ ...i, confidence: "low", note: i.note ?? "This message looked suspicious, so please check it carefully." }));
    result.summary = `⚠️ Looks like a manipulation attempt (${g.reasons[0]}). ${result.summary}`.trim();
  }
  result.security = { suspicious: g.suspicious, reasons: g.reasons };
  return result;
}
