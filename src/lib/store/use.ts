"use client";
import { useCallback, useEffect, useState } from "react";
import type { Item, Source } from "@/lib/types";
import { getStore } from "./index";

/** Loads items from the active store and lets screens change them. */
export function useItems() {
  const [items, setItems] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    setItems(await getStore().listItems());
    setLoaded(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
    window.addEventListener("sorted:items", reload);
    return () => window.removeEventListener("sorted:items", reload);
  }, [reload]);

  const update = useCallback(async (id: string, patch: Partial<Item>) => {
    await getStore().updateItem(id, patch);
    window.dispatchEvent(new Event("sorted:items"));
  }, []);

  const remove = useCallback(async (id: string) => {
    await getStore().deleteItem(id);
    window.dispatchEvent(new Event("sorted:items"));
  }, []);

  return { items, loaded, reload, update, remove };
}

export async function loadSource(id: string | null): Promise<Source | null> {
  if (!id) return null;
  return getStore().getSource(id);
}

export function notifyItemsChanged() {
  window.dispatchEvent(new Event("sorted:items"));
}
