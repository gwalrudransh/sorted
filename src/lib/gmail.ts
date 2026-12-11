"use client";
import { addFromInput } from "@/lib/add";
import { supabaseBrowser } from "@/lib/supabase/client";

const SEEN_KEY = "sorted.gmail.seen.v1";
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

export async function connectGmail() {
  document.cookie = "sorted_demo=; path=/; max-age=0";
  await supabaseBrowser().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${location.origin}/auth/callback?next=/app/settings`,
      scopes: `${GMAIL_SCOPE} ${CALENDAR_SCOPE}`,
      queryParams: { access_type: "offline", prompt: "consent" },
    },
  });
}

/** The Google access token from the most recent Gmail sign-in (valid for about an hour). */
export async function gmailToken(): Promise<string | null> {
  const { data } = await supabaseBrowser().auth.getSession();
  return data.session?.provider_token ?? null;
}

const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"); } catch { return []; } };

function b64(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
function bodyText(p: Part): string {
  if (p.mimeType === "text/plain" && p.body?.data) return b64(p.body.data);
  for (const c of p.parts ?? []) { const t = bodyText(c); if (t) return t; }
  if (p.mimeType === "text/html" && p.body?.data) return b64(p.body.data).replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ");
  return "";
}

export interface ScanResult { scanned: number; added: number; review: number; error?: string }

/** Reads recent inbox mail, sends each message through the extractor, and remembers what it has read. */
export async function scanGmail(max = 10): Promise<ScanResult> {
  const token = await gmailToken();
  if (!token) return { scanned: 0, added: 0, review: 0, error: "Gmail isn't connected, or the connection expired. Click Connect again." };
  const h = { Authorization: `Bearer ${token}` };
  const q = encodeURIComponent("newer_than:14d -category:promotions -category:social");
  const list = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${max}&q=${q}`, { headers: h });
  if (!list.ok) return { scanned: 0, added: 0, review: 0, error: list.status === 401 ? "The Gmail connection expired. Click Connect again." : `Gmail said no (${list.status}).` };
  const ids: { id: string }[] = (await list.json()).messages ?? [];
  const done = seen();
  let scanned = 0, added = 0, review = 0;
  for (const { id } of ids) {
    if (done.includes(id)) continue;
    const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, { headers: h });
    if (!r.ok) continue;
    const m = await r.json();
    const hdr = (n: string) => (m.payload?.headers ?? []).find((x: { name: string }) => x.name.toLowerCase() === n)?.value ?? "";
    const text = `From: ${hdr("from")}\nSubject: ${hdr("subject")}\n\n${bodyText(m.payload ?? {})}`.slice(0, 8000);
    done.push(id);
    scanned++;
    try {
      const res = await addFromInput({ text, sourceType: "email" });
      added += res.added.length; review += res.toReview.length;
    } catch { /* skip emails with nothing readable */ }
  }
  localStorage.setItem(SEEN_KEY, JSON.stringify(done.slice(-500)));
  return { scanned, added, review };
}
