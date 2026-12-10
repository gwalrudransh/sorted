"use client";
import { fmtDue } from "@/lib/dates";
import { KIND_STYLE } from "@/lib/kinds";
import type { Item } from "@/lib/types";

export function ItemRow({ item, onDone, first }: { item: Item; onDone?: (i: Item) => void; first?: boolean }) {
  const k = KIND_STYLE[item.kind];
  const done = item.status === "done";
  return (
    <div className="row" style={first ? { borderTop: 0 } : undefined}>
      {onDone && (
        <button aria-label={done ? "Mark not done" : "Mark done"} onClick={() => onDone(item)} style={{ width: 20, height: 20, borderRadius: 6, flex: "none", cursor: "pointer", border: `1.5px solid ${done ? "#6ee7a8" : "rgba(255,255,255,0.3)"}`, background: done ? "#6ee7a8" : "transparent", color: "#0b1020", fontSize: 12, lineHeight: 1 }}>{done ? "✓" : ""}</button>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 500, textDecoration: done ? "line-through" : "none", opacity: done ? 0.55 : 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</div>
        <div className="muted" style={{ fontSize: 11.5 }}>{fmtDue(item)}{item.amount ? ` · ${item.amount}` : ""}</div>
      </div>
      <span className="tag" style={{ color: k.color, background: k.bg }}>{k.label}</span>
    </div>
  );
}
