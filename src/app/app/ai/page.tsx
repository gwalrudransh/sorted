"use client";
import { useState } from "react";

interface Row { text: string; expectedKind: string; gotKind: string | null; expectedDate: string | null; gotDate: string | null; kindOk: boolean; dateOk: boolean; engine: string }
interface Report { total: number; pass: number; kindAccuracy: number; dateAccuracy: number; rows: Row[] }

export default function AiLab() {
  const [rep, setRep] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() { setBusy(true); setRep(await (await fetch("/api/eval")).json()); setBusy(false); }
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <div style={{ padding: "28px 32px", maxWidth: 940, display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 className="display" style={{ margin: 0, fontSize: 26 }}>🧪 AI lab</h1>
      <div className="card">
        <h2>How the AI works</h2>
        <div style={{ fontSize: 13.5, lineHeight: 1.7, color: "#d4d7ea" }}>
          <b>Structured extraction:</b> Gemini reads a message and returns items matching a strict JSON schema; every item keeps the exact quote it came from. A rules engine is the fallback.<br />
          <b>RAG:</b> saved messages are split into chunks, embedded, and the closest chunks are retrieved to answer a question (keyword search if no key).<br />
          <b>Agent with tools:</b> “Ask Sorted” lets the model choose between <code>list_items</code> and <code>search_messages</code>, then answers with sources. The tools it used are shown.<br />
          <b>MCP server:</b> <code>POST /api/mcp</code> exposes the same tools to other AI apps over the Model Context Protocol.<br />
          <b>Evals:</b> the button below runs a small labelled test set against the live extractor.
        </div>
      </div>
      <div className="card">
        <h2>Extraction eval</h2>
        <button className="btn primary" style={{ alignSelf: "flex-start" }} onClick={run} disabled={busy}>{busy ? "Running…" : "Run eval"}</button>
        {rep && (<>
          <div style={{ display: "flex", gap: 24 }}>
            <div><div className="display" style={{ fontSize: 28, fontWeight: 700 }}>{rep.pass}/{rep.total}</div><div className="muted" style={{ fontSize: 12 }}>fully correct</div></div>
            <div><div className="display" style={{ fontSize: 28, fontWeight: 700 }}>{pct(rep.kindAccuracy)}</div><div className="muted" style={{ fontSize: 12 }}>right type</div></div>
            <div><div className="display" style={{ fontSize: 28, fontWeight: 700 }}>{pct(rep.dateAccuracy)}</div><div className="muted" style={{ fontSize: 12 }}>right date</div></div>
            <div><div className="display" style={{ fontSize: 28, fontWeight: 700 }}>{rep.rows[0]?.engine}</div><div className="muted" style={{ fontSize: 12 }}>engine</div></div>
          </div>
          {rep.rows.map((r, n) => (
            <div key={n} className="row" style={{ alignItems: "flex-start" }}>
              <span style={{ fontSize: 16 }}>{r.kindOk && r.dateOk ? "✅" : "❌"}</span>
              <div style={{ flex: 1, fontSize: 13 }}>{r.text}<div className="muted" style={{ fontSize: 11.5 }}>expected {r.expectedKind} {r.expectedDate ?? "(any/no date)"} · got {r.gotKind ?? "nothing"} {r.gotDate ?? ""}</div></div>
            </div>))}
        </>)}
      </div>
    </div>
  );
}
