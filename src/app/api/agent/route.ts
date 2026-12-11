import { NextResponse } from "next/server";
import { runActionAgent } from "@/lib/ai/actionAgent";
import { dbRetrieve, indexMissing } from "@/lib/ai/dbrag";
import type { Context } from "@/lib/ai/tools";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";
import type { Item, Source } from "@/lib/types";

export const maxDuration = 60;

/** POST { instruction, today, items, sources } -> { message, proposals, steps }. Nothing is changed here. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const instruction = String(body.instruction ?? "").slice(0, 600);
    if (instruction.length < 3) return NextResponse.json({ error: "Tell me what to do." }, { status: 400 });
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 400) as Item[];
    const sources = (Array.isArray(body.sources) ? body.sources : []).slice(0, 150) as Source[];
    const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
    const ctx: Context = { items, sources };
    if (SUPABASE_ENABLED) {
      try {
        const { supabaseServer } = await import("@/lib/supabase/server");
        const sb = await supabaseServer();
        const { data: u } = await sb.auth.getUser();
        if (u.user) {
          await indexMissing(sb, u.user.id, 3).catch(() => 0);
          ctx.retriever = (q) => dbRetrieve(sb, q);
        }
      } catch { /* in-memory search */ }
    }
    return NextResponse.json(await runActionAgent(instruction, ctx, today));
  } catch (e) {
    console.error("[api/agent]", e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
