import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Daily digest email. Vercel Cron calls this once a day (see vercel.json) with
 * `Authorization: Bearer $CRON_SECRET`. Uses the Supabase service-role key (server only)
 * to read each person's active items, and Resend to send one short email.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resend = process.env.RESEND_API_KEY;
  if (!key || !resend) return NextResponse.json({ error: "missing SUPABASE_SERVICE_ROLE_KEY or RESEND_API_KEY" }, { status: 500 });

  const sb = createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
  const ymd = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10); // India time
  const today = ymd(new Date());
  const tomorrow = ymd(new Date(Date.now() + 86_400_000));

  const { data: items, error } = await sb.from("items").select("user_id,title,kind,due_date,due_time,amount").eq("status", "active").not("due_date", "is", null).lte("due_date", tomorrow);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byUser = new Map<string, typeof items>();
  for (const i of items ?? []) byUser.set(i.user_id, [...(byUser.get(i.user_id) ?? []), i]);

  let sent = 0;
  for (const [uid, list] of byUser) {
    const { data: u } = await sb.auth.admin.getUserById(uid);
    const to = u.user?.email;
    if (!to) continue;
    const line = (i: (typeof list)[number]) => `<li>${esc(i.title)}${i.amount ? ` (${esc(i.amount)})` : ""}${i.due_time ? ` at ${String(i.due_time).slice(0, 5)}` : ""}</li>`;
    const part = (title: string, rows: typeof list) => (rows.length ? `<h3>${title}</h3><ul>${rows.map(line).join("")}</ul>` : "");
    const html = `<div style="font-family:sans-serif"><h2>Your Sorted brief</h2>${part("Overdue", list.filter((i) => i.due_date < today))}${part("Today", list.filter((i) => i.due_date === today))}${part("Tomorrow", list.filter((i) => i.due_date === tomorrow))}<p><a href="${process.env.SITE_URL ?? ""}/app">Open Sorted</a></p></div>`;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resend}`, "content-type": "application/json" },
      body: JSON.stringify({ from: "Sorted <onboarding@resend.dev>", to, subject: `Sorted: ${list.length} thing${list.length === 1 ? "" : "s"} need you`, html }),
    });
    if (r.ok) sent++;
  }
  return NextResponse.json({ users: byUser.size, sent });
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
