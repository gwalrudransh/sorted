import { NextResponse } from "next/server";
import { runAgent } from "@/lib/ai/agent";
import type { Item, Source } from "@/lib/types";

/** POST { question, today, items, sources } -> agent answer with tool steps and citations. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const question = String(body.question ?? "").slice(0, 500);
    if (question.length < 2) return NextResponse.json({ error: "Ask a question." }, { status: 400 });
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 500) as Item[];
    const sources = (Array.isArray(body.sources) ? body.sources : []).slice(0, 200) as Source[];
    const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
    return NextResponse.json(await runAgent(question, { items, sources }, today));
  } catch (e) {
    console.error("[api/ask]", e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
