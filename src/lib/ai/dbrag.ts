import { GoogleGenAI } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chunk, embed, type Hit } from "./rag";
import { trackedGenerate } from "./telemetry";

/** Splits a source into chunks, embeds them, and stores them for hybrid search. */
export async function indexSource(sb: SupabaseClient, userId: string, source: { id: string; title: string; content: string }) {
  const pieces = chunk(`${source.title}. ${source.content}`);
  if (!pieces.length) return 0;
  const vectors = process.env.GEMINI_API_KEY ? await embed(pieces).catch(() => null) : null;
  await sb.from("chunks").delete().eq("source_id", source.id);
  const rows = pieces.map((content, i) => ({ user_id: userId, source_id: source.id, content, embedding: vectors?.[i]?.length ? JSON.stringify(vectors[i]) : null }));
  const { error } = await sb.from("chunks").insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

/** Indexes any of the user's sources that have no chunks yet (older notes, Gmail scans). */
export async function indexMissing(sb: SupabaseClient, userId: string, limit = 8) {
  const [{ data: sources }, { data: done }] = await Promise.all([
    sb.from("sources").select("id,title,content").order("created_at", { ascending: false }).limit(60),
    sb.from("chunks").select("source_id").limit(2000),
  ]);
  const have = new Set((done ?? []).map((d) => d.source_id));
  let n = 0;
  for (const s of (sources ?? []).filter((s) => !have.has(s.id)).slice(0, limit)) { await indexSource(sb, userId, s); n++; }
  return n;
}

/** Hybrid search in Postgres (vector + full-text, rank-fused), then an LLM re-rank of the shortlist. */
export async function dbRetrieve(sb: SupabaseClient, query: string, k = 4): Promise<Hit[]> {
  let qv: number[] | null = null;
  if (process.env.GEMINI_API_KEY) qv = (await embed([query], "RETRIEVAL_QUERY").catch(() => [null]))[0];
  const { data, error } = await sb.rpc("match_chunks", { query_text: query, query_embedding: qv?.length ? JSON.stringify(qv) : null, match_count: 8 });
  if (error) throw new Error(error.message);
  let hits: Hit[] = (data ?? []).map((r: { source_id: string; title: string; content: string; score: number }) => ({ sourceId: r.source_id, sourceTitle: r.title ?? "Note", text: r.content, score: r.score, method: "hybrid" as const }));
  if (hits.length > k && process.env.GEMINI_API_KEY) hits = await rerank(query, hits, k);
  return hits.slice(0, k);
}

async function rerank(query: string, hits: Hit[], k: number): Promise<Hit[]> {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const res = await trackedGenerate(ai, "rerank", {
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `Question: ${query}\n\nPassages:\n${hits.map((h, i) => `[${i}] ${h.text.slice(0, 400)}`).join("\n")}\n\nReturn the indexes of the ${k} passages that best answer the question, best first.`,
      config: { responseMimeType: "application/json", responseJsonSchema: { type: "object", properties: { best: { type: "array", items: { type: "integer" } } }, required: ["best"] }, temperature: 0 },
    });
    const order: number[] = JSON.parse(res.text ?? "{}").best ?? [];
    const picked = order.filter((i, n) => Number.isInteger(i) && hits[i] && order.indexOf(i) === n).map((i) => hits[i]);
    return picked.length ? picked : hits;
  } catch {
    return hits;
  }
}
