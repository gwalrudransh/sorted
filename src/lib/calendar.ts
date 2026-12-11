"use client";
import { gmailToken } from "@/lib/gmail";
import { getStore } from "@/lib/store";
import { notifyItemsChanged } from "@/lib/store/use";
import { parseDue, toDueString } from "@/lib/dates";

const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const PUSHED = "sorted.cal.pushed.v1";
const IMPORTED = "sorted.cal.imported.v1";
const read = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) ?? "[]"); } catch { return []; } };

export interface CalResult { imported: number; pushed: number; error?: string }

/** Imports the next 14 days of Google Calendar events, and adds Sorted's dated items to the calendar. */
export async function syncCalendar(): Promise<CalResult> {
  const token = await gmailToken();
  if (!token) return { imported: 0, pushed: 0, error: "Google isn't connected, or the connection expired. Click Connect again." };
  const h = { Authorization: `Bearer ${token}`, "content-type": "application/json" };
  const store = getStore();
  const now = new Date();
  const end = new Date(now.getTime() + 14 * 86_400_000);

  const res = await fetch(`${API}?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=${now.toISOString()}&timeMax=${end.toISOString()}`, { headers: h });
  if (!res.ok) return { imported: 0, pushed: 0, error: res.status === 403 ? "Google Calendar access was refused. Check the Calendar API and scope are enabled, then Connect again." : `Calendar said no (${res.status}).` };
  const events: { id: string; summary?: string; start: { date?: string; dateTime?: string } }[] = (await res.json()).items ?? [];

  const imported = read(IMPORTED);
  const existing = await store.listItems();
  let importedCount = 0;
  for (const ev of events) {
    if (imported.includes(ev.id) || !ev.summary) continue;
    const timed = Boolean(ev.start.dateTime);
    const due = timed ? toDueString(new Date(ev.start.dateTime!), true) : ev.start.date!;
    imported.push(ev.id);
    if (existing.some((i) => i.title === ev.summary && i.due === due)) continue; // already tracked
    const [it] = await store.addSuggestions(
      { type: "note", title: `Calendar: ${ev.summary}`, content: `${ev.summary} (from Google Calendar, ${due})`, summary: "Imported from Google Calendar", fileName: null },
      [{ kind: "appointment", title: ev.summary, due, hasTime: timed, confidence: "high", sourceQuote: ev.summary, note: "From Google Calendar" }],
    );
    await store.updateItem(it.id, { status: "active" });
    importedCount++;
  }
  localStorage.setItem(IMPORTED, JSON.stringify(imported.slice(-300)));

  const pushedIds = read(PUSHED);
  let pushed = 0;
  for (const i of await store.listItems()) {
    if (i.status !== "active" || !i.due || pushedIds.includes(i.id) || i.note === "From Google Calendar") continue;
    if (parseDue(i.due).getTime() < now.getTime() - 86_400_000) continue;
    const start = i.hasTime
      ? { dateTime: parseDue(i.due).toISOString() }
      : { date: i.due.slice(0, 10) };
    const stop = i.hasTime
      ? { dateTime: new Date(parseDue(i.due).getTime() + 3_600_000).toISOString() }
      : { date: toDueString(new Date(parseDue(i.due).getTime() + 86_400_000)) };
    const r = await fetch(API, { method: "POST", headers: h, body: JSON.stringify({ summary: `${i.title} (Sorted)`, start, end: stop, reminders: { useDefault: true } }) });
    if (r.ok) { pushedIds.push(i.id); pushed++; }
  }
  localStorage.setItem(PUSHED, JSON.stringify(pushedIds.slice(-500)));
  notifyItemsChanged();
  return { imported: importedCount, pushed };
}

/** Adds one event to the primary Google Calendar. Used by the agent after the person approves. */
export async function addCalendarEvent(title: string, due: string): Promise<string> {
  const token = await gmailToken();
  if (!token) throw new Error("Google isn't connected. Connect it in Settings first.");
  const timed = due.includes("T");
  const start = timed ? { dateTime: parseDue(due).toISOString() } : { date: due.slice(0, 10) };
  const end = timed ? { dateTime: new Date(parseDue(due).getTime() + 3_600_000).toISOString() } : { date: toDueString(new Date(parseDue(due).getTime() + 86_400_000)) };
  const r = await fetch(API, { method: "POST", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ summary: title, start, end }) });
  if (!r.ok) throw new Error(`Google Calendar said no (${r.status}).`);
  return (await r.json()).id as string;
}
