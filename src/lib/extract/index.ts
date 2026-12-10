import type { ExtractionResult } from "@/lib/types";
import { extractWithGemini } from "./gemini";
import { extractWithRules } from "./rules";

export interface ExtractOptions {
  sourceType: string;
  /** User's local date, YYYY-MM-DD. */
  today: string;
  timezone: string;
}

/** Use Gemini when a key is configured, and fall back to the rules engine on any failure. */
export async function extract(text: string, opts: ExtractOptions): Promise<ExtractionResult> {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await extractWithGemini(text, opts.sourceType, opts.today, opts.timezone);
    } catch (err) {
      console.error("[extract] Gemini failed, using rules fallback:", err);
    }
  }
  return extractWithRules(text, opts.today);
}
