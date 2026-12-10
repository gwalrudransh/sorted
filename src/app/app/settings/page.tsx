"use client";
import Link from "next/link";
import { useState } from "react";
import { syncCalendar, type CalResult } from "@/lib/calendar";
import { connectGmail, scanGmail, type ScanResult } from "@/lib/gmail";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";
import { useProfile } from "@/lib/profile";
import { getStore } from "@/lib/store";
import { resetDemo } from "@/lib/store/demo";
import { notifyItemsChanged } from "@/lib/store/use";

const STEPS = [
  ["Open WhatsApp", "Start a chat with the Sorted bot using the button on the last step."],
  ["Forward a message", "Long-press any message, tap Forward, and choose the Sorted bot."],
  ["Sorted reads it", "The AI finds deadlines, bills and tasks in the message."],
  ["Say hi", "Tap below to open the chat. This is a demo number for the showcase."],
];

export default function Settings() {
  const { profile, update } = useProfile();
  const [modal, setModal] = useState<null | "wa" | "tg" | "li">(null);
  const [step, setStep] = useState(0);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cal, setCal] = useState<CalResult | null>(null);
  const [syncing, setSyncing] = useState(false);
  const real = SUPABASE_ENABLED;
  const apps: [string, string, string, string, () => void][] = [
    ["📧", "Gmail", real ? "Connect" : "Demo", "Reads recent mail for dates, bills and jobs", () => { if (real) connectGmail(); else setModal("li"); }],
    ["📆", "Google Calendar", real ? "Connect" : "Demo", "Imports your events and adds your deadlines to your calendar", () => { if (real) connectGmail(); else setModal("li"); }],
    ["💬", "WhatsApp", "Set up", "Forward messages to the Sorted bot (demo)", () => { setStep(0); setModal("wa"); }],
    ["💼", "LinkedIn", "How it works", "LinkedIn blocks reading messages, so use Share", () => setModal("li")],
    ["✈️", "Telegram", "Set up", "Forward messages to the Sorted Telegram bot", () => setModal("tg")],
  ];

  return (
    <div style={{ padding: "28px 32px", maxWidth: 760, display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 className="display" style={{ margin: 0, fontSize: 26 }}>⚙️ Settings</h1>
      <div className="card">
        <h2>🔌 Connected apps</h2>
        {apps.map(([e, n, b, d, f], i) => <div key={n} className="row" style={i === 0 ? { borderTop: 0 } : undefined}>
          <span style={{ fontSize: 22 }}>{e}</span><div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{n}</div><div className="muted" style={{ fontSize: 12 }}>{d}</div></div>
          {b === "Connected" ? <span className="tag" style={{ background: "rgba(110,231,168,0.14)", color: "#6ee7a8" }}>Connected</span> : <button className="btn sm" onClick={f}>{b}</button>}
        </div>)}
        {real && (
          <div className="row">
            <div style={{ flex: 1, fontSize: 13 }}>After connecting Gmail, scan your last 14 days of mail.
              {scan && <div className="muted" style={{ fontSize: 12 }}>{scan.error ?? `Read ${scan.scanned} new emails: ${scan.added} added, ${scan.review} to review.`}</div>}</div>
            <button className="btn sm primary" disabled={scanning} onClick={async () => { setScanning(true); setScan(await scanGmail()); setScanning(false); }}>{scanning ? "Reading…" : "Scan Gmail now"}</button>
          </div>
        )}
        {real && (
          <div className="row">
            <div style={{ flex: 1, fontSize: 13 }}>After connecting, sync the next 14 days with Google Calendar.
              {cal && <div className="muted" style={{ fontSize: 12 }}>{cal.error ?? `Imported ${cal.imported} events and added ${cal.pushed} of your deadlines to the calendar.`}</div>}</div>
            <button className="btn sm primary" disabled={syncing} onClick={async () => { setSyncing(true); setCal(await syncCalendar()); setSyncing(false); }}>{syncing ? "Syncing…" : "Sync calendar now"}</button>
          </div>
        )}
        <div className="row" style={{ border: "1.5px dashed var(--line)", borderRadius: 12, padding: 12, marginTop: 4 }}><span style={{ fontSize: 22 }}>➕</span><div style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>Connect other apps</div><button className="btn sm" onClick={() => setModal("li")}>Browse apps</button></div>
      </div>
      <div className="card">
        <h2>⚡ Auto-add</h2>
        <div className="row" style={{ borderTop: 0 }}><div style={{ flex: 1, fontSize: 14 }}>Add sure things automatically<div className="muted" style={{ fontSize: 12 }}>Unsure ones wait in Review</div></div><Toggle on={profile.autoAdd} onClick={() => update({ autoAdd: !profile.autoAdd })} /></div>
      </div>
      <div className="card">
        <h2>🔔 Remind me via</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{["Email", "Browser", "WhatsApp", "Telegram"].map((c) => <button key={c} className={`chip ${profile.channels.includes(c) ? "on" : ""}`} onClick={() => update({ channels: profile.channels.includes(c) ? profile.channels.filter((x) => x !== c) : [...profile.channels, c] })}>{c}</button>)}</div>
      </div>
      <div className="card">
        <h2>🧪 AI lab</h2>
        <div className="muted" style={{ fontSize: 13 }}>See how the AI works, and test its accuracy.</div>
        <Link href="/app/ai" className="btn sm" style={{ alignSelf: "flex-start" }}>Open AI lab</Link>
      </div>
      <div className="card">
        <h2>🔒 Your data</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn sm" onClick={async () => { resetDemo(); notifyItemsChanged(); }}>Reset demo data</button>
          <button className="btn sm" onClick={async () => { if (confirm("Delete everything Sorted has stored?")) { await getStore().deleteAll(); notifyItemsChanged(); } }}>Delete all my data</button>
          <button className="btn sm" onClick={() => { localStorage.removeItem("sorted.profile.v1"); window.dispatchEvent(new Event("sorted:profile")); }}>Redo setup</button>
        </div>
      </div>
      {modal && (
        <div onClick={() => setModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(5,8,18,0.7)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center", zIndex: 50, padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} className="rise" style={{ width: 460, maxWidth: "100%", background: "#111832", border: "1px solid var(--line)", borderRadius: 20, padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
            {modal === "wa" ? (<>
              <div className="muted" style={{ fontSize: 12 }}>Step {step + 1} of 4</div>
              <h2 className="display" style={{ margin: 0 }}>{STEPS[step][0]}</h2>
              <div style={{ fontSize: 14, color: "#d4d7ea" }}>{STEPS[step][1]}</div>
              <div style={{ display: "flex", gap: 6 }}>{STEPS.map((_, i) => <span key={i} style={{ width: 8, height: 8, borderRadius: 4, background: i === step ? "var(--accent)" : "rgba(255,255,255,0.2)" }} />)}</div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <button className="btn" onClick={() => (step ? setStep(step - 1) : setModal(null))}>{step ? "Back" : "Close"}</button>
                {step < 3 ? <button className="btn primary" onClick={() => setStep(step + 1)}>Next</button>
                  : <a className="btn soft" href="https://wa.me/15550100199?text=Hi%20Sorted" target="_blank" rel="noreferrer">Open WhatsApp chat</a>}
              </div>
            </>) : (<>
              <h2 className="display" style={{ margin: 0 }}>{modal === "tg" ? "Telegram bot" : "LinkedIn and other apps"}</h2>
              <div style={{ fontSize: 14, color: "#d4d7ea" }}>{modal === "tg" ? "Telegram bots are free: forward any message to the Sorted bot and it will be read. The bot goes live when the backend is deployed." : "LinkedIn and Instagram don't let apps read personal messages. Use your phone's Share button and choose Sorted instead."}</div>
              <button className="btn" onClick={() => setModal(null)}>Got it</button>
            </>)}
          </div>
        </div>
      )}
    </div>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) { return <button aria-pressed={on} onClick={onClick} style={{ width: 42, height: 24, borderRadius: 12, border: 0, cursor: "pointer", background: on ? "var(--accent)" : "rgba(255,255,255,0.15)", position: "relative" }}><span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: 9, background: "#fff", transition: "left .2s" }} /></button>; }
