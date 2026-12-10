import type { ExtractedItem, Item, Source, SourceType } from "@/lib/types";

export interface NewSource {
  type: SourceType;
  title: string;
  content: string;
  summary: string | null;
  fileName: string | null;
}

/** Everything the screens need. Implemented by Supabase (real accounts) and localStorage (demo). */
export interface Store {
  mode: "supabase" | "demo";
  listItems(): Promise<Item[]>;
  getSource(id: string): Promise<Source | null>;
  listSources(): Promise<Source[]>;
  addSuggestions(source: NewSource, items: ExtractedItem[]): Promise<Item[]>;
  updateItem(id: string, patch: Partial<Item>): Promise<void>;
  deleteItem(id: string): Promise<void>;
  /** Removes everything the user stored (privacy control). */
  deleteAll(): Promise<void>;
}
