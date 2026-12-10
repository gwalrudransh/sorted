"use client";
import { useEffect, useState } from "react";
import { fmtDue } from "@/lib/dates";
import { CONF_COLOR, KIND_STYLE } from "@/lib/kinds";
import { loadSource, useItems } from "@/lib/store/use";
import type { Source } from "@/lib/types";

export default function Review() {
  const { items, loaded, update } = useItems();
  const list = items.filter((i) => i.status === "suggested");
  const [sel, setSel] = useState<string | null>(null);
  const [src, setSrc] = useState<Source | null>(null);
  const cur = list.find((i) => i.id === sel) ?? list[0] ?? null;

  useEffect(() => {
    let live = true;
    loadSource(cur?.sourceId ?? null).then((s) => live && setSrc(s));
    return () => { live = false; };
  }, [cur?.sourceId]);

  if (loaded && list.length === 0)
    return <div style={{ padding: 60, textAlign: "center" }}><div style={{ fontSize: 56 }}>🎉</div><h1 className="display">All sorted</h1><div className="muted">Nothing needs your review. New finds from your messages will show up here.</div></div>;

  const quote = cur?.sourceQuote;
  const body = src?.content ?? "";
  const at = quote ? body.indexOf(quote) : -1;

  return (
    <div style={{ padding: "28px 32px", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.1fr)", gap: 20 }} className="home">
      <div>
        <h1 className="display" style={{ margin: "0 0 4px", fontSize: 26 }}>📥 Review</h1>
        <div className="muted" style={{ fontSize: 13, marginBottom: 14 }}>{list.length} found by Sorted. Add the ones that are right.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {list.map((i) => { const k = KIND_STYLE[i.kind]; return (
            <div key={i.id} className="card" onClick={() => setSel(i.id)} style={{ cursor: "pointer", gap: 8, outline: cur?.id === i.id ? "1.5px solid var(--accent)" : "none" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="tag" style={{ color: k.color, background: k.bg }}>{k.label}</span>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: CONF_COLOR[i.confidence] }} title={`${i.confidence} confidence`} />
                <span className="muted" style={{ fontSize: 12, marginLeft: "auto" }}>{fmtDue(i)}</span>
              </div>
              <div style={{ fontWeight: 600, fontSize: 14.5 }}>{i.title}</div>
              {i.note && <div style={{ fontSize: 12, color: "#fcd34d" }}>{i.note}</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn sm primary" onClick={(e) => { e.stopPropagation(); update(i.id, { status: "active" }); }}>Add</button>
                <button className="btn sm" onClick={(e) => { e.stopPropagation(); update(i.id, { status: "dismissed" }); }}>Dismiss</button>
              </div>
            </div>); })}
        </div>
      </div>
      <div className="card" style={{ position: "sticky", top: 24, alignSelf: "start", maxHeight: "calc(100vh - 48px)", overflow: "auto" }}>
        <h2>📄 {src?.title ?? "Original message"}</h2>
        {src?.summary && <div className="muted" style={{ fontSize: 12.5 }}>{src.summary}</div>}
        <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6, color: "#d4d7ea" }}>
          {at >= 0 ? <>{body.slice(0, at)}<mark style={{ background: "rgba(139,146,255,0.35)", color: "var(--ink)", borderRadius: 4, padding: "1px 3px" }}>{quote}</mark>{body.slice(at + quote!.length)}</> : body || "No original text saved."}
        </div>
      </div>
    </div>
  );
}
