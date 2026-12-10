import type { ItemKind } from "@/lib/types";

export const KIND_STYLE: Record<ItemKind, { label: string; color: string; bg: string }> = {
  deadline: { label: "Deadline", color: "#a5abff", bg: "rgba(139,146,255,0.16)" },
  task: { label: "Task", color: "#c9b8f5", bg: "rgba(201,184,245,0.14)" },
  bill: { label: "Bill", color: "#fcd34d", bg: "rgba(252,211,77,0.14)" },
  appointment: { label: "Appointment", color: "#7dd3fc", bg: "rgba(125,211,252,0.14)" },
  reply: { label: "Reply", color: "#f9a8d4", bg: "rgba(249,168,212,0.14)" },
  promise: { label: "Promise", color: "#f9a8d4", bg: "rgba(249,168,212,0.14)" },
  job: { label: "Job", color: "#6ee7a8", bg: "rgba(110,231,168,0.14)" },
};

export const CONF_COLOR = { high: "#6ee7a8", medium: "#fcd34d", low: "#ff9b9b" } as const;
