"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { DEFAULT_PROFILE, readProfile, writeProfile, type Profile } from "@/lib/profile";

const SITUATIONS: [string, string, string][] = [
  ["studying", "🎓", "Studying"], ["jobhunt", "💼", "Looking for a job"], ["working", "🏢", "Working"],
  ["freelance", "🧑‍💻", "Freelancing"], ["break", "🌴", "Taking a break"],
];
const FOLLOW: Record<string, { q: string; opts: string[] }> = {
  studying: { q: "What are you studying?", opts: ["School", "College", "Exam prep", "Self-learning"] },
  jobhunt: { q: "What kind of jobs?", opts: ["Internships", "Full-time", "Freelance gigs", "Anything"] },
  working: { q: "What do you mostly juggle?", opts: ["Meetings", "Deadlines", "Clients", "Travel"] },
  freelance: { q: "What do you mostly juggle?", opts: ["Clients", "Invoices", "Deadlines", "Proposals"] },
  break: { q: "What would you like help with?", opts: ["Bills", "Appointments", "Plans", "Replies"] },
};
const SLIPS = ["Deadlines", "Bills", "Replies I owe people", "Promises I make", "Appointments", "Job applications", "Subscriptions"];
const CHANNELS = ["Email", "Browser", "WhatsApp", "Telegram"];

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(() => ({ ...DEFAULT_PROFILE, ...readProfile() }));
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const toggle = (key: "situation" | "topics" | "slips" | "channels", v: string) =>
    set({ [key]: p[key].includes(v) ? p[key].filter((x) => x !== v) : [...p[key], v] } as Partial<Profile>);

  const follow = FOLLOW[p.situation[0]] ?? null;
  const steps = 8;
  const canNext = step === 0 ? p.name.trim().length > 0 : step === 1 ? p.situation.length > 0 : true;

  function finish() {
    writeProfile({ ...p, onboarded: true });
    router.push("/app");
  }

  const Opt = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" className={`chip ${on ? "on" : ""}`} style={{ height: 44, fontSize: 14 }} onClick={onClick}>{children}</button>
  );

  return (
    <main style={{ position: "relative", minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, overflow: "hidden" }}>
      <div className="glow g1" /><div className="glow g2" />
      <div style={{ position: "relative", width: 560, maxWidth: "100%", display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Logo size={22} />
          <span className="muted" style={{ fontSize: 12 }}>{step + 1} of {steps}</span>
        </div>
        <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,0.08)" }}>
          <div style={{ height: 4, borderRadius: 2, background: "var(--accent)", width: `${((step + 1) / steps) * 100}%`, transition: "width .4s" }} />
        </div>
        <div key={step} className="rise" style={{ minHeight: 280, display: "flex", flexDirection: "column", gap: 18 }}>
          {step === 0 && (<>
            <h1 className="display" style={H}>First, what should I call you?</h1>
            <input className="input" autoFocus placeholder="Your name" value={p.name} onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && canNext && setStep(1)} />
          </>)}
          {step === 1 && (<>
            <h1 className="display" style={H}>What are you up to right now, {p.name || "friend"}?</h1>
            <div className="muted" style={{ fontSize: 13 }}>Pick all that fit.</div>
            <Wrap>{SITUATIONS.map(([k, e, l]) => <Opt key={k} on={p.situation.includes(k)} onClick={() => toggle("situation", k)}>{e} {l}</Opt>)}</Wrap>
          </>)}
          {step === 2 && (<>
            <h1 className="display" style={H}>{follow?.q ?? "What would you like help with?"}</h1>
            <Wrap>{(follow?.opts ?? FOLLOW.break.opts).map((o) => <Opt key={o} on={p.topics.includes(o)} onClick={() => toggle("topics", o)}>{o}</Opt>)}</Wrap>
          </>)}
          {step === 3 && (<>
            <h1 className="display" style={H}>What usually slips through the cracks?</h1>
            <Wrap>{SLIPS.map((o) => <Opt key={o} on={p.slips.includes(o)} onClick={() => toggle("slips", o)}>{o}</Opt>)}</Wrap>
          </>)}
          {step === 4 && (<>
            <h1 className="display" style={H}>Who handles the bills?</h1>
            <Wrap>{([["own", "Just me"], ["split", "I split them"], ["family", "Family does"], ["none", "No bills to track"]] as const).map(([k, l]) => <Opt key={k} on={p.bills === k} onClick={() => set({ bills: k })}>{l}</Opt>)}</Wrap>
          </>)}
          {step === 5 && (<>
            <h1 className="display" style={H}>How should I remind you?</h1>
            <Wrap>{CHANNELS.map((o) => <Opt key={o} on={p.channels.includes(o)} onClick={() => toggle("channels", o)}>{o}</Opt>)}</Wrap>
            <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>Remind me</div>
            <Wrap>{["Same day", "1 day before", "2 days before", "1 week before"].map((o) => <Opt key={o} on={p.remindBefore === o} onClick={() => set({ remindBefore: o })}>{o}</Opt>)}</Wrap>
            <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>Daily brief at</div>
            <Wrap>{["7 AM", "8 AM", "9 AM", "Off"].map((o) => <Opt key={o} on={p.brief === o} onClick={() => set({ brief: o })}>{o}</Opt>)}</Wrap>
          </>)}
          {step === 6 && (<>
            <h1 className="display" style={H}>Connect your apps so nothing slips</h1>
            <div className="muted" style={{ fontSize: 13 }}>Connect now or later in Settings. Each one sends messages to Sorted so the AI can read them.</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[["📧", "Gmail", "Reads new mail and finds dates, bills and jobs"], ["💬", "WhatsApp bot", "Forward messages to the Sorted bot (demo)"], ["✈️", "Telegram", "Forward messages to the Sorted bot"], ["💼", "LinkedIn", "Use Share, since LinkedIn blocks reading messages"], ["➕", "Other apps", "Anything else via Share, paste or upload"]].map(([e, n, d]) => (
                <div key={n} className="row" style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "12px 14px", background: "var(--panel)" }}>
                  <span style={{ fontSize: 20 }}>{e}</span>
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{n}</div><div className="muted" style={{ fontSize: 12 }}>{d}</div></div>
                  <button type="button" className="btn sm" onClick={() => toggle("channels", n)}>{p.channels.includes(n) ? "Chosen ✓" : n === "Gmail" ? "Connect" : "Set up later"}</button>
                </div>
              ))}
            </div>
          </>)}
          {step === 7 && (<>
            <h1 className="display" style={H}>Your home is ready, {p.name || "friend"} 🎉</h1>
            <div className="card" style={{ gap: 8 }}>
              <div style={{ fontSize: 13.5 }}><b>Doing:</b> {p.situation.map((s) => SITUATIONS.find((x) => x[0] === s)?.[2]).join(", ") || "Not set"}</div>
              <div style={{ fontSize: 13.5 }}><b>Watching for:</b> {p.slips.join(", ") || "Everything"}</div>
              <div style={{ fontSize: 13.5 }}><b>Reminders:</b> {p.remindBefore}, brief at {p.brief}</div>
            </div>
            <div className="muted" style={{ fontSize: 13 }}>Your home screen shows only the boxes that fit you. More can be added any time from “Add Task”.</div>
          </>)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <button className="btn" onClick={() => setStep(step - 1)} style={{ visibility: step ? "visible" : "hidden" }}>Back</button>
          {step < steps - 1
            ? <button className="btn primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>
            : <button className="btn primary" onClick={finish}>Take me home</button>}
        </div>
      </div>
    </main>
  );
}
const H: React.CSSProperties = { margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em" };
const Wrap = ({ children }: { children: React.ReactNode }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{children}</div>;
