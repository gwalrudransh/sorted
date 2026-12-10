"use client";
import { useProfile } from "@/lib/profile";

const BOXES: [string, string, string, string][] = [
  ["study", "🎓", "Study board", "Assignments and exams in one place"],
  ["jobs", "💼", "Job and internship tracker", "Every application and its stage"],
  ["followups", "📨", "Job follow-ups", "Nudges when a company goes quiet"],
  ["clients", "🧾", "Clients and invoices", "Who owes you and what's unpaid"],
  ["documents", "🪪", "Expiring documents", "Passport, licence, insurance renewals"],
  ["returns", "📦", "Return by", "Return windows for things you bought"],
  ["clash", "⚠️", "Clash detection", "Warns when two things overlap"],
  ["month", "🗓️", "Month view", "A calendar of everything"],
  ["activity", "🧾", "Recent activity", "What Sorted did lately"],
];

export default function AddTask() {
  const { profile, update } = useProfile();
  return (
    <div style={{ padding: "28px 32px", maxWidth: 980 }}>
      <h1 className="display" style={{ margin: "0 0 4px", fontSize: 26 }}>＋ Add Task</h1>
      <div className="muted" style={{ fontSize: 13.5, marginBottom: 18 }}>Pick extra boxes for your home screen. Remove them any time.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 14 }}>
        {BOXES.map(([k, e, t, d]) => { const on = profile.boxes.includes(k); return (
          <div key={k} className="card" style={{ gap: 8 }}>
            <div style={{ fontSize: 28 }}>{e}</div><div style={{ fontWeight: 600 }}>{t}</div><div className="muted" style={{ fontSize: 12.5, flex: 1 }}>{d}</div>
            <button className={`btn sm ${on ? "soft" : "primary"}`} onClick={() => update({ boxes: on ? profile.boxes.filter((x) => x !== k) : [...profile.boxes, k] })}>{on ? "Added ✓" : "Add to home"}</button>
          </div>); })}
      </div>
    </div>
  );
}
