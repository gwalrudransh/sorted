import { GoogleGenAI } from "@google/genai";
import type { Source } from "@/lib/types";
import { record } from "./telemetry";

export interface Hit { sourceId: string; sourceTitle: string; text: string; score: number; method: "embedding" | "keyword" | "hybrid" }

const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
const cache = new Map<string, number[]>();

/** Splits a source into overlapping chunks so each embedding covers one idea. */
export function chunk(text: string, size = 500, overlap = 80): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= size) return clean ? [clean] : [];
  const out: string[] = [];
  for (let i = 0; i < clean.length; i += size - overlap) out.push(clean.slice(i, i + size));
  return out;
}

const cosine = (a: number[], b: number[]) => {
  let d = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return d / (Math.sqrt(x * y) || 1);
};

export async function embed(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY" = "RETRIEVAL_DOCUMENT"): Promise<number[][]> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const missing = texts.filter((t) => !cache.has(taskType + t));
  for (let i = 0; i < missing.length; i += 90) {
    const batch = missing.slice(i, i + 90);
    const t0 = Date.now();
    const res = await ai.models.embedContent({ model: EMBED_MODEL, contents: batch, config: { outputDimensionality: 768, taskType } });
    await record({ at: new Date().toISOString(), kind: "embed", model: EMBED_MODEL, tokensIn: batch.reduce((a, t) => a + Math.ceil(t.length / 4), 0), tokensOut: 0, latencyMs: Date.now() - t0, ok: true });
    res.embeddings?.forEach((e, n) => cache.set(taskType + batch[n], e.values ?? []));
  }
  return texts.map((t) => cache.get(taskType + t) ?? []);
}

const STOP = new Set("the a an and or to of in on for is are was were be i you it my me what when who how do did can with at by this that".split(" "));
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9₹]+/).filter((w) => w.length > 1 && !STOP.has(w));

/** Keyword fallback (BM25-style overlap) used when no Gemini key is set. */
function keywordScore(q: string[], chunkText: string) {
  const w = words(chunkText);
  if (!w.length) return 0;
  const set = new Map<string, number>();
  w.forEach((x) => set.set(x, (set.get(x) ?? 0) + 1));
  return q.reduce((s, t) => s + (set.has(t) ? 1 + Math.log(set.get(t)!) : 0), 0) / Math.sqrt(w.length);
}

export async function retrieve(query: string, sources: Source[], k = 4): Promise<Hit[]> {
  const pieces = sources.flatMap((s) => chunk(`${s.title}. ${s.content}`).map((text) => ({ s, text })));
  if (!pieces.length || !query.trim()) return [];
  if (process.env.GEMINI_API_KEY) {
    try {
      const [qv] = await embed([query], "RETRIEVAL_QUERY");
      const pv = await embed(pieces.map((p) => p.text));
      return pieces
        .map((p, i) => ({ sourceId: p.s.id, sourceTitle: p.s.title, text: p.text, score: cosine(qv, pv[i]), method: "embedding" as const }))
        .sort((a, b) => b.score - a.score).slice(0, k).filter((h) => h.score > 0.45);
    } catch (e) {
      console.error("[rag] embeddings failed, using keywords:", e);
    }
  }
  const q = words(query);
  return pieces
    .map((p) => ({ sourceId: p.s.id, sourceTitle: p.s.title, text: p.text, score: keywordScore(q, p.text), method: "keyword" as const }))
    .filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}
