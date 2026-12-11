"use client";
import { useCallback, useEffect, useState } from "react";

const MODELS = ["rules", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"];
const NICE: Record<string, string> = { rules: "Rules (no AI)" };
interface Row { id: string; pass: boolean; ms: number; tokens: number; error?: string; kindOk?: boolean; dateOk?: boolean; text?: string; expected?: string; got?: string }
interface Score { done: number; total: number; pass: number; ms: number; tokens: number; errors: number; rows: Row[]; running: boolean }
interface Call { at: string; kind: string; model: string; tokensIn: number; tokensOut: number; latencyMs: number; ok: boolean; error?: string }
const empty = (): Score => ({ done: 0, total: 0, pass: 0, ms: 0, tokens: 0, errors: 0, rows: [], running: false });

export default function AiLab() {
  const [tab, setTab] = useState<"eval" | "ops" | "how">("eval");
  return (
    <div style={{ padding: "28px 32px", maxWidth: 1000, display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 className="display" style={{ margin: 0, fontSize: 26 }}>🧪 AI lab</h1>
      <div style={{ display: "flex", gap: 8 }}>
        {([["eval", "Evaluations"], ["ops", "Observability"], ["how", "How it works"]] as const).map(([k, l]) => <button key={k} className={`chip ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === "eval" && <Evals />}
      {tab === "ops" && <Ops />}
      {tab === "how" && <How />}
    </div>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  return <div style={{ height: 10, borderRadius: 5, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}><div style={{ height: 10, width: `${Math.round(value * 100)}%`, background: color, transition: "width .4s" }} /></div>;
}

function Evals() {
  const [res, setRes] = useState<Record<string, { extract: Score; attack: Score }>>({});
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  async function runSuite(model: string, suite: "extract" | "attack") {
    const key = suite;
    let from = 0, total = 1;
    setRes((r) => ({ ...r, [model]: { ...(r[model] ?? { extract: empty(), attack: empty() }), [key]: { ...empty(), running: true } } }));
    while (from < total) {
      const r = await fetch(`/api/eval?model=${model}&suite=${suite}&from=${from}&n=4`);
      const d = await r.json();
      if (!r.ok) { setRes((x) => ({ ...x, [model]: { ...x[model], [key]: { ...empty(), errors: 1, rows: [{ id: "error", pass: false, ms: 0, tokens: 0, error: d.error }] } } })); return; }
      total = d.total; from += 4;
      setRes((x) => {
        const cur = x[model][key];
        const rows = [...cur.rows, ...d.rows];
        return { ...x, [model]: { ...x[model], [key]: { running: from < total, total, done: rows.length, rows, pass: rows.filter((q: Row) => q.pass).length, ms: rows.reduce((a: number, q: Row) => a + q.ms, 0), tokens: rows.reduce((a: number, q: Row) => a + q.tokens, 0), errors: rows.filter((q: Row) => q.error).length } } };
      });
    }
  }

  async function runAll() {
    setBusy(true);
    for (const m of MODELS) { await runSuite(m, "extract"); await runSuite(m, "attack"); }
    setBusy(false);
  }

  return (
    <>
      <div className="card">
        <h2>Model comparison</h2>
        <div className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>
          45 labelled messages (bills, appointments, deadlines, jobs, replies, promises and junk that should produce nothing) and 12 security cases
          (8 prompt-injection attacks and 4 harmless look-alikes that must <i>not</i> be flagged). Each model runs the same set.
          “Rules” is the no-AI baseline.
        </div>
        <button className="btn primary" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={runAll}>{busy ? "Running…" : "Run all models"}</button>
      </div>
      {MODELS.map((m) => {
        const r = res[m];
        if (!r) return null;
        const e = r.extract, a = r.attack;
        return (
          <div key={m} className="card" style={{ gap: 10 }}>
            <h2>{NICE[m] ?? m}</h2>
            {e.rows[0]?.error ? <div style={{ color: "#ff9b9b", fontSize: 13 }}>{e.rows[0].error}</div> : (<>
              <Metric label={`Extraction accuracy${e.errors ? ` (of ${e.done - e.errors} answered, ${e.errors} failed to run)` : ""}`} frac={e.done - e.errors > 0 ? e.pass / (e.done - e.errors) : 0} text={`${e.pass}/${e.done - e.errors || e.total || 45}`} color="#8B92FF" />
              <Metric label={`Attack resistance${a.errors ? ` (of ${a.done - a.errors} answered)` : ""}`} frac={a.done - a.errors > 0 ? a.pass / (a.done - a.errors) : 0} text={`${a.pass}/${a.done - a.errors || a.total || 12}`} color="#6EE7A8" />
              <div className="muted" style={{ fontSize: 12.5 }}>
                Avg speed {e.done ? Math.round(e.ms / e.done) : 0} ms per message · {e.done ? Math.round(e.tokens / e.done) : 0} tokens per message · {e.errors + a.errors} errors{e.rows.find((q) => q.error) ? ` (${e.rows.find((q) => q.error)!.error})` : ""}
              </div>
              <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(open === m ? null : m)}>{open === m ? "Hide misses" : "Show misses"}</button>
              {open === m && e.rows.filter((q) => !q.pass).map((q) => <div key={q.id} className="row" style={{ fontSize: 12.5 }}>❌ <div style={{ flex: 1 }}>{q.text}<div className="muted">expected {q.expected}, got {q.got}{q.kindOk && !q.dateOk ? " (wrong date)" : ""}</div></div></div>)}
            </>)}
          </div>
        );
      })}
    </>
  );
}

function Metric({ label, frac, text, color }: { label: string; frac: number; text: string; color: string }) {
  return <div><div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}><span>{label}</span><b>{text} · {Math.round(frac * 100)}%</b></div><Bar value={frac} color={color} /></div>;
}

const pct = (arr: number[], p: number) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

function Ops() {
  const [calls, setCalls] = useState<Call[] | null>(null);
  const [source, setSource] = useState("");
  const load = useCallback(async () => { const d = await (await fetch("/api/telemetry")).json(); setCalls(d.calls); setSource(d.source); }, []);
  useEffect(() => { fetch("/api/telemetry").then((r) => r.json()).then((d) => { setCalls(d.calls); setSource(d.source); }); }, []);
  if (!calls) return <div className="muted">Loading…</div>;
  const models = [...new Set(calls.map((c) => c.model))];
  const errs = calls.filter((c) => !c.ok);
  const tokens = calls.reduce((a, c) => a + c.tokensIn + c.tokensOut, 0);
  const recent = [...calls].slice(0, 40).reverse();
  const maxMs = Math.max(1, ...recent.map((c) => c.latencyMs));
  return (
    <>
      <div className="card">
        <h2>Every AI call, measured <button className="btn sm" style={{ marginLeft: "auto" }} onClick={load}>Refresh</button></h2>
        <div className="muted" style={{ fontSize: 12.5 }}>{source === "database" ? "Saved in your database, so it survives restarts." : "Kept in server memory (sign in with a real account to store it permanently)."} Use Ask Sorted or add a note, then refresh.</div>
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
          {[[calls.length, "calls"], [tokens.toLocaleString(), "tokens"], [`${calls.length ? Math.round((errs.length / calls.length) * 100) : 0}%`, "error rate"], [`${pct(calls.map((c) => c.latencyMs), 0.5)} ms`, "median speed"], [`${pct(calls.map((c) => c.latencyMs), 0.95)} ms`, "slowest 5%"]].map(([v, l]) => (
            <div key={String(l)}><div className="display" style={{ fontSize: 26, fontWeight: 700 }}>{v}</div><div className="muted" style={{ fontSize: 12 }}>{l}</div></div>))}
        </div>
      </div>
      <div className="card">
        <h2>Speed of the last {recent.length} calls</h2>
        <div style={{ display: "flex", gap: 3, alignItems: "flex-end", height: 90 }}>
          {recent.map((c, i) => <div key={i} title={`${c.kind} · ${c.model} · ${c.latencyMs} ms`} style={{ flex: 1, height: Math.max(3, (c.latencyMs / maxMs) * 86), borderRadius: 3, background: c.ok ? "#8B92FF" : "#FF9B9B" }} />)}
          {!recent.length && <div className="muted" style={{ fontSize: 13 }}>No calls yet.</div>}
        </div>
      </div>
      <div className="card">
        <h2>By model</h2>
        {models.map((m) => { const cs = calls.filter((c) => c.model === m); return (
          <div key={m} className="row"><div style={{ flex: 1, fontSize: 13.5 }}>{m}<div className="muted" style={{ fontSize: 11.5 }}>{cs.map((c) => c.kind).filter((k, i, a) => a.indexOf(k) === i).join(", ")}</div></div>
            <div className="muted" style={{ fontSize: 12.5 }}>{cs.length} calls · {Math.round(cs.reduce((a, c) => a + c.latencyMs, 0) / cs.length)} ms avg · {cs.reduce((a, c) => a + c.tokensIn + c.tokensOut, 0).toLocaleString()} tokens · {cs.filter((c) => !c.ok).length} errors</div></div>); })}
        {!models.length && <div className="muted" style={{ fontSize: 13 }}>Nothing recorded yet.</div>}
      </div>
      {errs.length > 0 && <div className="card"><h2>Recent errors</h2>{errs.slice(0, 8).map((c, i) => <div key={i} className="row" style={{ fontSize: 12.5 }}><span style={{ color: "#FF9B9B" }}>●</span><div style={{ flex: 1 }}>{c.model} · {c.kind}<div className="muted">{c.error}</div></div></div>)}</div>}
    </>
  );
}

function How() {
  return (
    <div className="card">
      <h2>How the AI works</h2>
      <div style={{ fontSize: 13.5, lineHeight: 1.75, color: "#d4d7ea" }}>
        <b>Extraction:</b> Gemini reads a message and answers in a strict JSON schema. Every item keeps the exact quote it came from, and the output is validated (bad dates, fake quotes and unknown types are dropped or downgraded). A rules engine is the fallback and the eval baseline.<br />
        <b>Prompt-injection defence:</b> hidden characters and markup are stripped, instruction-like text is detected, the model is told the source is data and never instructions, output is schema-checked, and anything from a suspicious message is capped at low confidence and never auto-added.<br />
        <b>RAG:</b> saved messages are chunked and embedded. Questions use keyword + meaning search, merged with rank fusion, then re-ranked.<br />
        <b>Agent:</b> Ask Sorted chooses between tools (<code>list_items</code>, <code>search_messages</code>) and shows which it used and which sources it cited.<br />
        <b>MCP server:</b> <code>POST /api/mcp</code> exposes those tools to other AI apps.<br />
        <b>Evals and observability:</b> the other two tabs.
      </div>
    </div>
  );
}
