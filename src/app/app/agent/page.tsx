"use client";
import { useEffect, useState } from "react";
import { addLog, execute, readLog, undo, type LogEntry } from "@/lib/agentExec";
import type { AgentRun, Proposal } from "@/lib/ai/actionAgent";
import { toDueString } from "@/lib/dates";
import { getStore } from "@/lib/store";
import { useItems } from "@/lib/store/use";

const IDEAS = ["Handle my Review inbox", "Plan my week and put my deadlines on my calendar", "Who is waiting on me? Draft replies", "What is overdue? Reschedule anything that makes sense"];
const ICON: Record<string, string> = { create_item: "➕", update_item: "✏️", complete_item: "✅", resolve_suggestion: "📥", draft_reply: "✉️", add_calendar_event: "📆" };
const LABEL: Record<string, string> = { create_item: "Add item", update_item: "Change item", complete_item: "Mark done", resolve_suggestion: "Review decision", draft_reply: "Draft reply", add_calendar_event: "Add to calendar" };

type State = "pending" | "done" | "rejected" | "error";

export default function Agent() {
  const { items } = useItems();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<AgentRun | null>(null);
  const [err, setErr] = useState("");
  const [state, setState] = useState<Record<string, { s: State; msg?: string }>>({});
  const [args, setArgs] = useState<Record<string, Record<string, unknown>>>({});
  const [log, setLog] = useState<LogEntry[]>([]);
  useEffect(() => { setLog(readLog()); }, []);

  async function go(instruction: string) {
    if (instruction.trim().length < 3) return;
    setBusy(true); setErr(""); setRun(null); setState({}); setArgs({});
    try {
      const res = await fetch("/api/agent", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ instruction, today: toDueString(new Date()), items: items.filter((i) => i.status !== "dismissed"), sources: await getStore().listSources() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Failed");
      setRun(d);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  const argsOf = (p: Proposal) => ({ ...p.args, ...(args[p.id] ?? {}) });

  async function approve(p: Proposal) {
    try {
      const entry = await execute({ ...p, args: argsOf(p) }, items);
      addLog(entry); setLog(readLog());
      setState((s) => ({ ...s, [p.id]: { s: "done", msg: entry.summary } }));
    } catch (e) { setState((s) => ({ ...s, [p.id]: { s: "error", msg: (e as Error).message } })); }
  }
  async function approveAll() { for (const p of run?.proposals ?? []) if ((state[p.id]?.s ?? "pending") === "pending") await approve(p); }

  const pending = (run?.proposals ?? []).filter((p) => (state[p.id]?.s ?? "pending") === "pending");

  return (
    <div style={{ padding: "28px 32px", maxWidth: 860, display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <h1 className="display" style={{ margin: 0, fontSize: 26 }}>🤖 AI Agent</h1>
        <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>Tell Sorted a job. It reads your messages and items, plans, and lines up actions. <b style={{ color: "var(--ink)" }}>Nothing changes until you approve it</b>, and everything can be undone.</div>
      </div>
      <div className="card">
        <form onSubmit={(e) => { e.preventDefault(); go(text); }} style={{ display: "flex", gap: 8 }}>
          <input className="input" placeholder="e.g. Sort out my Review inbox and reschedule anything overdue" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn primary" disabled={busy} style={{ height: 46 }}>{busy ? "Working…" : "Do it"}</button>
        </form>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{IDEAS.map((i) => <button key={i} className="chip" onClick={() => { setText(i); go(i); }}>{i}</button>)}</div>
      </div>
      {err && <div style={{ color: "#ff9b9b", fontSize: 13 }}>{err}</div>}
      {run && (
        <div className="card" style={{ gap: 12 }}>
          <h2>💬 {run.engine === "gemini-agent" ? "Agent" : "Basic mode"}</h2>
          <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{run.message}</div>
          {run.steps.length > 0 && <div className="muted" style={{ fontSize: 11.5 }}>🔧 Worked through: {run.steps.map((s) => s.tool).join(" → ")}</div>}
        </div>
      )}
      {run && run.proposals.length > 0 && (
        <div className="card" style={{ gap: 10 }}>
          <h2>Waiting for your approval <span className="muted" style={{ fontSize: 12 }}>{pending.length} left</span>
            {pending.length > 1 && <button className="btn sm primary" style={{ marginLeft: "auto" }} onClick={approveAll}>Approve all {pending.length}</button>}</h2>
          {run.proposals.map((p) => {
            const st = state[p.id] ?? { s: "pending" as State };
            const a = argsOf(p) as Record<string, string>;
            return (
              <div key={p.id} className="row" style={{ alignItems: "flex-start", opacity: st.s === "rejected" ? 0.45 : 1 }}>
                <span style={{ fontSize: 20 }}>{ICON[p.tool] ?? "•"}</span>
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{LABEL[p.tool] ?? p.tool}{a.decision ? ` (${a.decision})` : ""}: “{a.title ?? items.find((i) => i.id === a.id)?.title ?? ""}”</div>
                  {(a.due) && <div className="muted" style={{ fontSize: 12 }}>Date: {a.due}</div>}
                  {p.tool === "draft_reply" && <textarea className="input" style={{ height: 120, padding: 10, fontFamily: "inherit" }} value={String(a.body ?? "")} onChange={(e) => setArgs((x) => ({ ...x, [p.id]: { ...x[p.id], body: e.target.value } }))} />}
                  <div className="muted" style={{ fontSize: 12 }}>Why: {p.reason}</div>
                  {st.msg && <div style={{ fontSize: 12, color: st.s === "error" ? "#ff9b9b" : "#6ee7a8" }}>{st.s === "error" ? "⚠️ " : "✓ "}{st.msg}</div>}
                </div>
                {st.s === "pending" && <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn sm primary" onClick={() => approve(p)}>{p.tool === "draft_reply" ? "Copy" : "Approve"}</button>
                  <button className="btn sm" onClick={() => setState((s) => ({ ...s, [p.id]: { s: "rejected" } }))}>Skip</button>
                </div>}
              </div>);
          })}
        </div>
      )}
      <div className="card">
        <h2>📜 What the agent has done</h2>
        {log.length === 0 && <div className="muted" style={{ fontSize: 13 }}>Nothing yet.</div>}
        {log.slice(0, 15).map((e) => (
          <div key={e.id} className="row"><div style={{ flex: 1, fontSize: 13, textDecoration: e.undone ? "line-through" : "none" }}>{e.summary}<div className="muted" style={{ fontSize: 11.5 }}>{new Date(e.at).toLocaleString()}</div></div>
            {e.undo && !e.undone && <button className="btn sm" onClick={async () => { await undo(e); setLog(readLog()); }}>Undo</button>}</div>))}
      </div>
    </div>
  );
}
