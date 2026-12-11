import { NextResponse } from "next/server";
import { recentCalls, type AiCall } from "@/lib/ai/telemetry";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";

/** Recent AI calls: from the database for signed-in users, otherwise from this server's memory. */
export async function GET() {
  if (SUPABASE_ENABLED) {
    try {
      const { supabaseServer } = await import("@/lib/supabase/server");
      const sb = await supabaseServer();
      const { data: u } = await sb.auth.getUser();
      if (u.user) {
        const { data, error } = await sb.from("ai_calls").select("*").order("created_at", { ascending: false }).limit(500);
        if (!error && data) {
          const calls: AiCall[] = data.map((r) => ({ at: r.created_at, kind: r.kind, model: r.model, tokensIn: r.tokens_in, tokensOut: r.tokens_out, latencyMs: r.latency_ms, ok: r.ok, error: r.error ?? undefined }));
          return NextResponse.json({ source: "database", calls });
        }
      }
    } catch { /* fall through to memory */ }
  }
  return NextResponse.json({ source: "memory", calls: recentCalls().filter((c) => c.kind !== "eval") });
}
