import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_ENABLED, SUPABASE_URL } from "@/lib/supabase/config";

/** Keeps the Supabase login session fresh and protects /app when real accounts are enabled. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!SUPABASE_ENABLED) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const isDemo = request.cookies.get("sorted_demo")?.value === "1";
  if (request.nextUrl.pathname.startsWith("/app") && !data.user && !isDemo) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  // A real signed-in user must never see demo data, even if an old demo cookie is still around.
  if (data.user && isDemo) response.cookies.set("sorted_demo", "", { path: "/", maxAge: 0 });
  return response;
}

export const config = {
  matcher: ["/app/:path*", "/auth/:path*"],
};
