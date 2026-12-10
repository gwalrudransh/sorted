import type { Item } from "@/lib/types";

const DAY = 86_400_000;

export function startOfToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Parses "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" as local time. */
export function parseDue(due: string): Date {
  const [d, t] = due.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [hh, mm] = (t ?? "00:00").split(":").map(Number);
  return new Date(y, m - 1, day, hh || 0, mm || 0);
}

/** Whole days from today to the due date (negative = overdue). */
export function daysUntil(due: string, now = new Date()) {
  const d = parseDue(due);
  const dd = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((dd.getTime() - startOfToday(now).getTime()) / DAY);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function clock(d: Date) {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h % 12 || 12}:${m} ${h >= 12 ? "PM" : "AM"}`;
}

export function fmtDue(item: Pick<Item, "due" | "hasTime">, now = new Date()): string {
  if (!item.due) return "No date";
  const n = daysUntil(item.due, now);
  const d = parseDue(item.due);
  const time = item.hasTime ? ` ${clock(d)}` : "";
  if (n === 0) return `Today${time}`;
  if (n === 1) return `Tomorrow${time}`;
  if (n > 1 && n < 7) return `${WEEKDAYS[d.getDay()]}${time}`;
  if (n === -1) return "Yesterday";
  if (n < 0) return `${-n} days late`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ""}${time}`;
}

export type Bucket = "overdue" | "today" | "week" | "later" | "nodate";

export function bucketOf(item: Pick<Item, "due">, now = new Date()): Bucket {
  if (!item.due) return "nodate";
  const n = daysUntil(item.due, now);
  if (n < 0) return "overdue";
  if (n === 0) return "today";
  if (n <= 7) return "week";
  return "later";
}

export function toDueString(d: Date, withTime = false) {
  const p = (x: number) => String(x).padStart(2, "0");
  const ymd = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return withTime ? `${ymd}T${p(d.getHours())}:${p(d.getMinutes())}` : ymd;
}

export const monthName = (i: number) => MONTHS[i];
export const weekdayName = (i: number) => WEEKDAYS[i];
