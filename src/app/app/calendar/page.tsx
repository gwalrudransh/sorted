"use client";
import { useState } from "react";
import { daysUntil, parseDue } from "@/lib/dates";
import { useItems } from "@/lib/store/use";

export default function Calendar() {
  const { items } = useItems();
  const [off, setOff] = useState(0);
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + off);
  const first = base.getDay();
  const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const live = items.filter((i) => i.status === "active" && i.due);
  const cells = Array.from({ length: first + days }, (_, n) => (n < first ? null : n - first + 1));
  const on = (d: number) => live.filter((i) => { const x = parseDue(i.due!); return x.getFullYear() === base.getFullYear() && x.getMonth() === base.getMonth() && x.getDate() === d; });
  const clash = (d: number) => on(d).filter((i) => i.hasTime).length > 1;
  return (
    <div style={{ padding: "28px 32px", maxWidth: 1000 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <h1 className="display" style={{ margin: 0, fontSize: 26, flex: 1 }}>📅 {base.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h1>
        <button className="btn sm" onClick={() => setOff(off - 1)}>←</button><button className="btn sm" onClick={() => setOff(0)}>Today</button><button className="btn sm" onClick={() => setOff(off + 1)}>→</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 6 }}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="muted" style={{ fontSize: 11, textAlign: "center" }}>{d}</div>)}
        {cells.map((d, n) => d === null ? <div key={n} /> : (
          <div key={n} className="card" style={{ minHeight: 92, padding: 8, gap: 4, borderColor: clash(d) ? "#ff9b9b" : undefined, animation: "none" }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: daysUntil(`${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`) === 0 ? "var(--accent)" : "var(--muted)" }}>{d}{clash(d) ? " ⚠️" : ""}</div>
            {on(d).slice(0, 3).map((i) => <div key={i.id} style={{ fontSize: 11, background: "rgba(139,146,255,0.16)", borderRadius: 5, padding: "2px 5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.title}</div>)}
            {on(d).length > 3 && <div className="muted" style={{ fontSize: 10 }}>+{on(d).length - 3}</div>}
          </div>))}
      </div>
    </div>
  );
}
