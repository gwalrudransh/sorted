"use client";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";
import { demoStore } from "./demo";
import { supabaseStore } from "./supabase";
import type { Store } from "./types";

export function isDemoSession() {
  return typeof document !== "undefined" && document.cookie.includes("sorted_demo=1");
}

/** Real accounts use Supabase; the demo (or a setup with no Supabase keys) uses the browser. */
export function getStore(): Store {
  return SUPABASE_ENABLED && !isDemoSession() ? supabaseStore : demoStore;
}

export type { Store } from "./types";
