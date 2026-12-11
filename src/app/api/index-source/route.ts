import { NextResponse } from "next/server";
import { indexMissing, indexSource } from "@/lib/ai/dbrag";
import { supabaseServer } from "@/lib/supabase/server";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";

/** POST { sourceId } indexes one source; POST {} indexes anything not indexed yet. Signed-in users only. */
export async function POST(req: Request) {
  if (!SUPABASE_ENABLED) return NextResponse.json({ indexed: 0 });
  try {
    const sb = await supabaseServer();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return NextResponse.json({ indexed: 0 });
    const body = await req.json().catch(() => ({}));
    if (body.sourceId) {
      const { data } = await sb.from("sources").select("id,title,content").eq("id", body.sourceId).maybeSingle();
      return NextResponse.json({ indexed: data ? await indexSource(sb, u.user.id, data) : 0 });
    }
    return NextResponse.json({ indexed: await indexMissing(sb, u.user.id) });
  } catch (e) {
    console.error("[index-source]", e);
    return NextResponse.json({ indexed: 0, error: "indexing unavailable (run the 002_ai.sql migration)" });
  }
}
