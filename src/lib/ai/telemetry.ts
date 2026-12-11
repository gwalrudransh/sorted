import type { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from "@google/genai";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";

export interface AiCall {
  at: string;
  kind: "extract" | "agent" | "embed" | "rerank" | "eval";
  model: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  ok: boolean;
  error?: string;
}

const g = globalThis as unknown as { __sortedCalls?: AiCall[] };
const buffer = (g.__sortedCalls ??= []);

/** Records one AI call: in memory (demo / this server instance) and in Supabase when a user is signed in. */
export async function record(call: AiCall) {
  buffer.unshift(call);
  buffer.length = Math.min(buffer.length, 300);
  if (!SUPABASE_ENABLED || call.kind === "eval") return;
  try {
    const { supabaseServer } = await import("@/lib/supabase/server");
    const sb = await supabaseServer();
    const { data } = await sb.auth.getUser();
    if (!data.user) return;
    await sb.from("ai_calls").insert({
      user_id: data.user.id, kind: call.kind, model: call.model, tokens_in: call.tokensIn, tokens_out: call.tokensOut,
      latency_ms: call.latencyMs, ok: call.ok, error: call.error?.slice(0, 300) ?? null,
    });
  } catch {
    /* telemetry must never break a request */
  }
}

export function recentCalls() {
  return buffer.slice();
}

/** generateContent with timing, token counts and error capture. */
export async function trackedGenerate(ai: GoogleGenAI, kind: AiCall["kind"], params: GenerateContentParameters): Promise<GenerateContentResponse> {
  const t0 = Date.now();
  try {
    const res = await ai.models.generateContent(params);
    await record({ at: new Date().toISOString(), kind, model: String(params.model), tokensIn: res.usageMetadata?.promptTokenCount ?? 0, tokensOut: res.usageMetadata?.candidatesTokenCount ?? 0, latencyMs: Date.now() - t0, ok: true });
    return res;
  } catch (e) {
    await record({ at: new Date().toISOString(), kind, model: String(params.model), tokensIn: 0, tokensOut: 0, latencyMs: Date.now() - t0, ok: false, error: (e as Error).message });
    throw e;
  }
}
