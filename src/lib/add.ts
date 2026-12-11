"use client";
import { getStore } from "@/lib/store";
import { readProfile } from "@/lib/profile";
import { notifyItemsChanged } from "@/lib/store/use";
import type { Item } from "@/lib/types";

export interface AddResult { added: Item[]; toReview: Item[]; summary: string; engine: string; security?: { suspicious: boolean; reasons: string[] } }

/** Sends text or a file to the AI, saves what it finds, and auto-adds the sure ones. */
export async function addFromInput(input: { text?: string; file?: File; sourceType?: string }): Promise<AddResult> {
  const today = new Date().toISOString().slice(0, 10);
  let res: Response;
  if (input.file) {
    const fd = new FormData();
    fd.set("file", input.file);
    fd.set("today", today);
    res = await fetch("/api/extract", { method: "POST", body: fd });
  } else {
    res = await fetch("/api/extract", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: input.text, sourceType: input.sourceType ?? "note", today }),
    });
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Couldn't read that.");

  const store = getStore();
  const first = String(data.text).split("\n").find((l: string) => l.trim()) ?? "Note";
  const items = await store.addSuggestions(
    { type: data.sourceType, title: data.fileName ?? first.slice(0, 60), content: data.text, summary: data.summary, fileName: data.fileName },
    data.items,
  );
  if (store.mode === "supabase" && items[0]?.sourceId) fetch("/api/index-source", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sourceId: items[0].sourceId }) }).catch(() => {});
  const auto = readProfile().autoAdd;
  const added: Item[] = [];
  const toReview: Item[] = [];
  for (const it of items) {
    if (auto && !data.security?.suspicious && it.confidence === "high" && it.due) {
      await store.updateItem(it.id, { status: "active" });
      added.push({ ...it, status: "active" });
    } else toReview.push(it);
  }
  notifyItemsChanged();
  return { added, toReview, summary: data.summary, engine: data.engine, security: data.security };
}
