"use client";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ExtractedItem, Item, Source } from "@/lib/types";
import type { NewSource, Store } from "./types";

type Row = Record<string, unknown>;

function toItem(r: Row): Item {
  const date = r.due_date as string | null;
  const time = (r.due_time as string | null)?.slice(0, 5) ?? null;
  return {
    id: r.id as string,
    kind: r.kind as Item["kind"],
    title: r.title as string,
    due: date ? (time ? `${date}T${time}` : date) : null,
    hasTime: Boolean(time),
    confidence: r.confidence as Item["confidence"],
    sourceQuote: (r.source_quote as string) ?? "",
    note: (r.note as string) ?? null,
    amount: (r.amount as string) ?? null,
    company: (r.company as string) ?? null,
    role: (r.role as string) ?? null,
    jobStage: (r.job_stage as Item["jobStage"]) ?? null,
    status: r.status as Item["status"],
    sourceId: (r.source_id as string) ?? null,
    createdAt: r.created_at as string,
    completedAt: (r.completed_at as string) ?? null,
  };
}

function toRow(p: Partial<Item>): Row {
  const row: Row = {};
  if (p.kind !== undefined) row.kind = p.kind;
  if (p.title !== undefined) row.title = p.title;
  if (p.due !== undefined) {
    row.due_date = p.due ? p.due.slice(0, 10) : null;
    row.due_time = p.due && p.due.includes("T") ? p.due.slice(11, 16) : null;
  }
  if (p.status !== undefined) row.status = p.status;
  if (p.confidence !== undefined) row.confidence = p.confidence;
  if (p.sourceQuote !== undefined) row.source_quote = p.sourceQuote;
  if (p.note !== undefined) row.note = p.note;
  if (p.amount !== undefined) row.amount = p.amount;
  if (p.company !== undefined) row.company = p.company;
  if (p.role !== undefined) row.role = p.role;
  if (p.jobStage !== undefined) row.job_stage = p.jobStage;
  if (p.completedAt !== undefined) row.completed_at = p.completedAt;
  return row;
}

async function userId() {
  const { data } = await supabaseBrowser().auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

export const supabaseStore: Store = {
  mode: "supabase",
  async listItems() {
    const { data, error } = await supabaseBrowser()
      .from("items")
      .select("*")
      .neq("status", "dismissed")
      .order("due_date", { ascending: true, nullsFirst: false });
    if (error) throw error;
    return (data ?? []).map(toItem);
  },
  async listSources() {
    const { data } = await supabaseBrowser().from("sources").select("*").order("created_at", { ascending: false }).limit(200);
    return (data ?? []).map((d: Record<string, string>) => ({ id: d.id, type: d.type, title: d.title, content: d.content, summary: d.summary, fileName: d.file_name, createdAt: d.created_at }) as Source);
  },
  async getSource(id) {
    const { data } = await supabaseBrowser().from("sources").select("*").eq("id", id).maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      type: data.type,
      title: data.title,
      content: data.content,
      summary: data.summary,
      fileName: data.file_name,
      createdAt: data.created_at,
    } as Source;
  },
  async addSuggestions(src: NewSource, extracted: ExtractedItem[]) {
    const sb = supabaseBrowser();
    const user_id = await userId();
    const { data: source, error } = await sb
      .from("sources")
      .insert({ user_id, type: src.type, title: src.title, content: src.content, summary: src.summary, file_name: src.fileName })
      .select()
      .single();
    if (error) throw error;
    if (!extracted.length) return [];
    const rows = extracted.map((e) => ({ ...toRow({ ...e, status: "suggested" }), user_id, source_id: source.id }));
    const { data, error: e2 } = await sb.from("items").insert(rows).select();
    if (e2) throw e2;
    return (data ?? []).map(toItem);
  },
  async updateItem(id, patch) {
    const { error } = await supabaseBrowser().from("items").update(toRow(patch)).eq("id", id);
    if (error) throw error;
  },
  async deleteItem(id) {
    const { error } = await supabaseBrowser().from("items").delete().eq("id", id);
    if (error) throw error;
  },
  async deleteAll() {
    const sb = supabaseBrowser();
    const user_id = await userId();
    await sb.from("items").delete().eq("user_id", user_id);
    await sb.from("sources").delete().eq("user_id", user_id);
  },
};
