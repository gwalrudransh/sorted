"use client";
import { fmtDue } from "@/lib/dates";
import { KIND_STYLE } from "@/lib/kinds";
import { useItems } from "@/lib/store/use";

export default function Activity() {
  const { items } = useItems();
  const rows = [...items].sort((a, b) => (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt));
  const label = { suggested: "Found, needs review", active: "Added", done: "Completed", dismissed: "Dismissed" } as const;
  return (
    <div style={{ padding: "28px 32px", maxWidth: 820 }}>
      <h1 className="display" style={{ margin: "0 0 16px", fontSize: 26 }}>🧾 Activity log</h1>
      <div className="card">
        {rows.length === 0 && <div className="muted">Nothing yet.</div>}
        {rows.map((i, n) => <div key={i.id} className="row" style={n === 0 ? { borderTop: 0 } : undefined}>
          <span className="tag" style={{ color: KIND_STYLE[i.kind].color, background: KIND_STYLE[i.kind].bg }}>{KIND_STYLE[i.kind].label}</span>
          <div style={{ flex: 1, fontSize: 13.5 }}>{i.title}<div className="muted" style={{ fontSize: 11.5 }}>{label[i.status]} · {new Date(i.completedAt ?? i.createdAt).toLocaleDateString()}</div></div>
          <span className="muted" style={{ fontSize: 12 }}>{fmtDue(i)}</span>
        </div>)}
      </div>
    </div>
  );
}
