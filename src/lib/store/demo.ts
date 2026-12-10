"use client";
import type { ExtractedItem, Item, Source } from "@/lib/types";
import type { NewSource, Store } from "./types";
import { sampleData } from "./sample";

const KEY = "sorted.demo.v1";

interface DemoDB {
  items: Item[];
  sources: Source[];
}

function load(): DemoDB {
  if (typeof window === "undefined") return { items: [], sources: [] };
  const raw = window.localStorage.getItem(KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as DemoDB;
    } catch {
      /* fall through to fresh sample data */
    }
  }
  const fresh = sampleData();
  save(fresh);
  return fresh;
}

function save(db: DemoDB) {
  window.localStorage.setItem(KEY, JSON.stringify(db));
}

const uid = () => crypto.randomUUID();

export const demoStore: Store = {
  mode: "demo",
  async listItems() {
    return load().items.filter((i) => i.status !== "dismissed");
  },
  async listSources() {
    return load().sources;
  },
  async getSource(id) {
    return load().sources.find((s) => s.id === id) ?? null;
  },
  async addSuggestions(src: NewSource, extracted: ExtractedItem[]) {
    const db = load();
    const source: Source = { ...src, id: uid(), createdAt: new Date().toISOString() };
    const items: Item[] = extracted.map((e) => ({
      ...e,
      id: uid(),
      status: "suggested",
      sourceId: source.id,
      createdAt: source.createdAt,
      completedAt: null,
    }));
    db.sources.unshift(source);
    db.items.unshift(...items);
    save(db);
    return items;
  },
  async updateItem(id, patch) {
    const db = load();
    db.items = db.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
    save(db);
  },
  async deleteItem(id) {
    const db = load();
    db.items = db.items.filter((i) => i.id !== id);
    save(db);
  },
  async deleteAll() {
    save({ items: [], sources: [] });
  },
};

/** Puts the sample data back, used by "Reset demo". */
export function resetDemo() {
  save(sampleData());
}
