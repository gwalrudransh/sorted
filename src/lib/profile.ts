"use client";
import { useCallback, useEffect, useState } from "react";

export interface Profile {
  name: string;
  situation: string[]; // studying | jobhunt | working | freelance | break
  level: string;
  topics: string[];
  slips: string[];
  bills: "own" | "split" | "family" | "none";
  brief: string;
  remindBefore: string;
  channels: string[];
  autoAdd: boolean;
  boxes: string[]; // extra boxes added from "Add Task"
  onboarded: boolean;
}

export const DEFAULT_PROFILE: Profile = {
  name: "",
  situation: [],
  level: "",
  topics: [],
  slips: [],
  bills: "own",
  brief: "8 AM",
  remindBefore: "1 day before",
  channels: ["Email", "Browser"],
  autoAdd: true,
  boxes: [],
  onboarded: false,
};

const KEY = "sorted.profile.v1";

export function readProfile(): Profile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function writeProfile(p: Profile) {
  window.localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new Event("sorted:profile"));
}

/** Reads the profile in the browser and keeps screens in sync when it changes. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => setProfile(readProfile());
    load();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    window.addEventListener("sorted:profile", load);
    return () => window.removeEventListener("sorted:profile", load);
  }, []);
  const update = useCallback((patch: Partial<Profile>) => {
    const next = { ...readProfile(), ...patch };
    writeProfile(next);
  }, []);
  return { profile, update, ready };
}

/** Which home-screen boxes this person sees, decided by the onboarding answers. */
export function homeBoxes(p: Profile) {
  const student = p.situation.includes("studying");
  const jobs = p.situation.includes("jobhunt");
  return {
    study: student || p.boxes.includes("study"),
    jobs: jobs || p.boxes.includes("jobs"),
    followups: p.boxes.includes("followups") || jobs,
    money: p.bills !== "none",
    social: p.slips.includes("Replies I owe people") || p.slips.includes("Promises I make") || p.slips.length === 0,
    month: p.boxes.includes("month"),
    activity: p.boxes.includes("activity"),
  };
}
