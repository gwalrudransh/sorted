import { NextResponse } from "next/server";
import { extract } from "@/lib/extract";

/** A small labelled test set. Dates are relative to today so the check never goes stale. */
const CASES: { text: string; kind: string; offset: number | null }[] = [
  { text: "Your electricity bill of ₹1,840 is due tomorrow. Please pay to avoid disconnection.", kind: "bill", offset: 1 },
  { text: "Reminder: your dentist appointment is today at 6:30 PM.", kind: "appointment", offset: 0 },
  { text: "Please submit the project report by tomorrow evening.", kind: "deadline", offset: 1 },
  { text: "Thank you for applying for the Backend Intern role. We will be in touch.", kind: "job", offset: null },
  { text: "Hey, can you send me the notes by tomorrow?", kind: "reply", offset: 1 },
  { text: "I'll send you the photos tomorrow, pakka.", kind: "promise", offset: 1 },
  { text: "Rent of ₹12,000 is due on the 5th.", kind: "bill", offset: -1 },
];

const iso = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

export async function GET() {
  const today = iso(0);
  const rows = [];
  for (const c of CASES) {
    const r = await extract(c.text, { sourceType: "message", today, timezone: "Asia/Kolkata" });
    const best = r.items[0];
    const expDate = c.offset === null || c.offset === -1 ? null : iso(c.offset);
    const kindOk = Boolean(best) && best.kind === c.kind;
    const dateOk = c.offset === -1 ? Boolean(best?.due) : expDate === null ? true : best?.due?.slice(0, 10) === expDate;
    rows.push({ text: c.text, expectedKind: c.kind, gotKind: best?.kind ?? null, expectedDate: expDate, gotDate: best?.due ?? null, kindOk, dateOk, engine: r.engine });
  }
  const pass = rows.filter((r) => r.kindOk && r.dateOk).length;
  return NextResponse.json({ total: rows.length, pass, kindAccuracy: rows.filter((r) => r.kindOk).length / rows.length, dateAccuracy: rows.filter((r) => r.dateOk).length / rows.length, rows });
}
