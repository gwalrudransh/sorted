"use client";
import { addCalendarEvent } from "@/lib/calendar";
import { getStore } from "@/lib/store";
import { notifyItemsChanged } from "@/lib/store/use";
import { ITEM_KINDS, type Item, type ItemKind } from "@/lib/types";
import type { Proposal } from "@/lib/ai/actionAgent";

export interface LogEntry {
  id: string;
  at: string;
  tool: string;
  summary: string;
  undo?: { kind: "delete"; itemId: string } | { kind: "patch"; itemId: string; patch: Partial<Item> };
  undone?: boolean;
}

const KEY = "sorted.agent.log.v1";
export const readLog = (): LogEntry[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const writeLog = (l: LogEntry[]) => localStorage.setItem(KEY, JSON.stringify(l.slice(0, 100)));
export function addLog(e: LogEntry) { writeLog([e, ...readLog()]); }

const DUE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const uid = () => Math.random().toString(36).slice(2, 10);

/** Runs ONE approved proposal. Every change is validated here, because the model's output is untrusted. */
export async function execute(p: Proposal, items: Item[]): Promise<LogEntry> {
  const store = getStore();
  const a = p.args as Record<string, string | undefined>;
  const base = { id: uid(), at: new Date().toISOString(), tool: p.tool };
  const find = (id?: string) => { const it = items.find((i) => i.id === id); if (!it) throw new Error("That item no longer exists."); return it; };

  switch (p.tool) {
    case "create_item": {
      const kind = ITEM_KINDS.includes(a.kind as ItemKind) ? (a.kind as ItemKind) : "task";
      const title = String(a.title ?? "").trim().slice(0, 120);
      if (!title) throw new Error("No title.");
      const due = a.due && DUE.test(a.due) ? a.due : null;
      const [it] = await store.addSuggestions(
        { type: "note", title: "Added by Sorted agent", content: `${title}\nAdded by the Sorted agent. Reason: ${a.reason ?? ""}`, summary: null, fileName: null },
        [{ kind, title, due, hasTime: Boolean(due?.includes("T")), confidence: "high", sourceQuote: title, note: "Added by the agent" }],
      );
      await store.updateItem(it.id, { status: "active" });
      notifyItemsChanged();
      return { ...base, summary: `Added “${title}”`, undo: { kind: "delete", itemId: it.id } };
    }
    case "update_item": {
      const it = find(a.id);
      const patch: Partial<Item> = {};
      if (a.due && DUE.test(a.due)) { patch.due = a.due; patch.hasTime = a.due.includes("T"); }
      if (a.title) patch.title = a.title.slice(0, 120);
      const prior: Partial<Item> = { due: it.due, hasTime: it.hasTime, title: it.title };
      await store.updateItem(it.id, patch);
      notifyItemsChanged();
      return { ...base, summary: `Updated “${it.title}”`, undo: { kind: "patch", itemId: it.id, patch: prior } };
    }
    case "complete_item": {
      const it = find(a.id);
      await store.updateItem(it.id, { status: "done", completedAt: new Date().toISOString() });
      notifyItemsChanged();
      return { ...base, summary: `Marked done: “${it.title}”`, undo: { kind: "patch", itemId: it.id, patch: { status: it.status, completedAt: null } } };
    }
    case "resolve_suggestion": {
      const it = find(a.id);
      const status = a.decision === "add" ? "active" : "dismissed";
      await store.updateItem(it.id, { status });
      notifyItemsChanged();
      return { ...base, summary: `${status === "active" ? "Added" : "Dismissed"}: “${it.title}”`, undo: { kind: "patch", itemId: it.id, patch: { status: it.status } } };
    }
    case "add_calendar_event": {
      if (!a.due || !DUE.test(a.due)) throw new Error("The date wasn't clear.");
      await addCalendarEvent(String(a.title ?? "Event").slice(0, 120), a.due);
      return { ...base, summary: `Added to Google Calendar: “${a.title}”` };
    }
    case "draft_reply": {
      await navigator.clipboard?.writeText(`${a.subject ? `Subject: ${a.subject}\n\n` : ""}${a.body ?? ""}`).catch(() => {});
      return { ...base, summary: `Copied a draft reply to ${a.to ?? "someone"}` };
    }
    default:
      throw new Error("Unknown action.");
  }
}

export async function undo(entry: LogEntry) {
  const store = getStore();
  if (entry.undo?.kind === "delete") await store.deleteItem(entry.undo.itemId);
  else if (entry.undo?.kind === "patch") await store.updateItem(entry.undo.itemId, entry.undo.patch);
  notifyItemsChanged();
  writeLog(readLog().map((e) => (e.id === entry.id ? { ...e, undone: true } : e)));
}
