import { GoogleGenAI } from "@google/genai";
import type { ExtractionResult } from "@/lib/types";
import { buildPrompt, extractionSchema } from "./prompt";
import { sanitizeItems } from "./sanitize";

// Free-tier friendly default. Override with GEMINI_MODEL if Google renames models.
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export async function extractWithGemini(
  text: string,
  sourceType: string,
  today: string,
  timezone: string,
): Promise<ExtractionResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey });
  const res = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    contents: buildPrompt(text, sourceType, today, timezone),
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: extractionSchema,
      temperature: 0.1,
    },
  });
  const raw = JSON.parse(res.text ?? "{}");
  return {
    engine: "gemini",
    summary: typeof raw.summary === "string" ? raw.summary : "",
    items: sanitizeItems(raw.items, text),
  };
}
