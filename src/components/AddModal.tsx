"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { addFromInput, type AddResult } from "@/lib/add";
import { fmtDue } from "@/lib/dates";

export function AddModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"paste" | "upload" | "more">("paste");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<AddResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function run(input: { text?: string; file?: File }) {
    setBusy(true); setErr("");
    try { setResult(await addFromInput(input)); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(5,8,18,0.7)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center", zIndex: 50, padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="rise" style={{ width: 560, maxWidth: "100%", background: "#111832", border: "1px solid var(--line)", borderRadius: 20, padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 className="display" style={{ margin: 0, fontSize: 20 }}>Add an email, PDF or note</h2>
          <button className="btn sm" onClick={onClose}>Close</button>
        </div>
        {result ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{result.added.length + result.toReview.length === 0 ? "I didn't find anything with a date in that." : `Found ${result.added.length + result.toReview.length} thing${result.added.length + result.toReview.length === 1 ? "" : "s"} ✓`}</div>
            {result.security?.suspicious && <div style={{ background: "rgba(255,155,155,0.12)", border: "1px solid rgba(255,155,155,0.4)", borderRadius: 10, padding: "8px 12px", fontSize: 12.5, color: "#ff9b9b" }}>🛡️ Sorted spotted something suspicious ({result.security.reasons.join(", ")}). Nothing from this message is added automatically.</div>}
            <div className="muted" style={{ fontSize: 13 }}>{result.summary}</div>
            {[...result.added.map((i) => ({ i, a: true })), ...result.toReview.map((i) => ({ i, a: false }))].map(({ i, a }) => (
              <div key={i.id} className="row" style={{ borderTop: "1px solid var(--line)" }}>
                <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 600 }}>{i.title}</div><div className="muted" style={{ fontSize: 12 }}>{fmtDue(i)}{i.note ? ` · ${i.note}` : ""}</div></div>
                <span className="tag" style={{ background: a ? "rgba(110,231,168,0.14)" : "rgba(252,211,77,0.14)", color: a ? "#6ee7a8" : "#fcd34d" }}>{a ? "Added" : "Needs a look"}</span>
              </div>
            ))}
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              {result.toReview.length > 0 && <Link href="/app/review" className="btn primary" onClick={onClose}>Review {result.toReview.length}</Link>}
              <button className="btn" onClick={() => { setResult(null); setText(""); }}>Add another</button>
            </div>
          </div>
        ) : (<>
          <div style={{ display: "flex", gap: 8 }}>
            {([["paste", "Paste"], ["upload", "Upload"], ["more", "More ways"]] as const).map(([k, l]) => <button key={k} className={`chip ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
          </div>
          {tab === "paste" && (<>
            <textarea className="input" style={{ height: 180, padding: 14, resize: "none", fontFamily: "inherit" }} placeholder="Paste an email, a message, or just type a note…" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn primary" disabled={busy || text.trim().length < 5} onClick={() => run({ text })}>{busy ? "Reading…" : "Find deadlines and tasks"}</button>
          </>)}
          {tab === "upload" && (<>
            <div onClick={() => fileRef.current?.click()} style={{ height: 180, border: "1.5px dashed rgba(139,146,255,0.4)", borderRadius: 14, display: "grid", placeItems: "center", cursor: "pointer", textAlign: "center" }}>
              <div><div style={{ fontSize: 30 }}>📄</div><div style={{ fontWeight: 600, marginTop: 6 }}>{busy ? "Reading…" : "Click to choose a PDF or .txt file"}</div><div className="muted" style={{ fontSize: 12 }}>Up to 8 MB</div></div>
            </div>
            <input ref={fileRef} type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) run({ file: f }); e.target.value = ""; }} />
          </>)}
          {tab === "more" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[["📨", "Forward an email", "Coming with the Gmail connection"], ["📱", "Share from your phone", "Install Sorted, then use Share → Sorted"], ["💬", "WhatsApp or Telegram bot", "Forward a message to the Sorted bot"], ["📧", "Connect Gmail", "Set up in Settings"]].map(([e, t, d]) => (
                <div key={t} className="row"><span style={{ fontSize: 20 }}>{e}</span><div><div style={{ fontWeight: 600, fontSize: 14 }}>{t}</div><div className="muted" style={{ fontSize: 12 }}>{d}</div></div></div>
              ))}
              <Link href="/app/settings" className="btn" style={{ marginTop: 8 }} onClick={onClose}>Open Settings</Link>
            </div>
          )}
          {err && <div style={{ color: "#ff9b9b", fontSize: 13 }}>{err}</div>}
        </>)}
      </div>
    </div>
  );
}
