import { NextResponse } from "next/server";
import { runAgent } from "@/lib/ai/agent";
import { dbRetrieve, indexMissing } from "@/lib/ai/dbrag";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";
import type { Item, Source } from "@/lib/types";
import type { Context } from "@/lib/ai/tools";

/** POST { question, today, items, sources } -> agent answer with tool steps and citations. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const question = String(body.question ?? "").slice(0, 500);
    if (question.length < 2) return NextResponse.json({ error: "Ask a question." }, { status: 400 });
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 500) as Item[];
    const sources = (Array.isArray(body.sources) ? body.sources : []).slice(0, 200) as Source[];
    const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
    const ctx: Context = { items, sources };
    if (SUPABASE_ENABLED) {
      try {
        const { supabaseServer } = await import("@/lib/supabase/server");
        const sb = await supabaseServer();
        const { data: u } = await sb.auth.getUser();
        if (u.user) {
          await indexMissing(sb, u.user.id, 5).catch(() => 0);
          ctx.retriever = (q) => dbRetrieve(sb, q);
        }
      } catch { /* fall back to in-memory search */ }
    }
    return NextResponse.json(await runAgent(question, ctx, today));
  } catch (e) {
    console.error("[api/ask]", e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
