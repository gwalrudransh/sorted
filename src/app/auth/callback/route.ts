import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Google sign-in lands here; we swap the one-time code for a session. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const rawNext = url.searchParams.get("next") ?? "/app";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/app";
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const res = NextResponse.redirect(new URL(next, url.origin));
      res.cookies.set("sorted_demo", "", { path: "/", maxAge: 0 });
      return res;
    }
  }
  return NextResponse.redirect(new URL("/?error=signin", url.origin));
}
