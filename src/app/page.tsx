"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { SUPABASE_ENABLED } from "@/lib/supabase/config";
import { supabaseBrowser } from "@/lib/supabase/client";

const CARDS = [
  ["📧", "Email → deadline", "“Assignment due Fri 5 PM” added for you"],
  ["💸", "Bill spotted", "Rent ₹12,000 due on the 1st"],
  ["💼", "Job tracked", "Interview at Acme, Tue 11 AM"],
  ["💬", "Promise remembered", "“I'll send it tomorrow” → reminder"],
  ["📄", "PDF read", "Syllabus turned into 9 dates"],
  ["🔔", "Gentle nudges", "Reminded a day before, never spammed"],
  ["📅", "Clash alert", "Two things at 3 PM Thursday"],
  ["✨", "Ask anything", "“What's due this week?”"],
];

function Column({ offset, dir }: { offset: number; dir: "up" | "down" }) {
  const list = [...CARDS.slice(offset), ...CARDS.slice(0, offset)];
  return (
    <div className="col" style={{ width: 250, overflow: "hidden", height: "100%" }}>
      <div className="track" style={{ display: "flex", flexDirection: "column", gap: 14, animation: `${dir} ${60 + offset * 6}s linear infinite` }}>
        {[...list, ...list].map(([e, t, d], i) => (
          <div className="fc" key={i}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{e} {t}</div>
            <div style={{ fontSize: 12 }}>{d}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function demo() {
    document.cookie = "sorted_demo=1; path=/; max-age=31536000";
    router.push("/app");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!SUPABASE_ENABLED) return demo();
    setBusy(true);
    setMsg("");
    const sb = supabaseBrowser();
    const res = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    if (mode === "up" && !res.data.session) return setMsg("Check your email to confirm your account, then sign in.");
    document.cookie = "sorted_demo=; path=/; max-age=0";
    router.push("/app");
  }

  async function google() {
    if (!SUPABASE_ENABLED) return demo();
    if (process.env.NEXT_PUBLIC_GOOGLE_ENABLED !== "true") return setMsg("Google sign-in isn't switched on yet. Use email and password, or try the demo.");
    await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
  }

  return (
    <main style={{ position: "relative", minHeight: "100vh", overflow: "hidden", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="glow g1" /><div className="glow g2" /><div className="glow g3" />
      <div aria-hidden style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "space-around", opacity: 0.9, maskImage: "radial-gradient(circle at center, transparent 18%, #000 70%)" }}>
        <Column offset={0} dir="up" /><Column offset={3} dir="down" /><div className="hide-sm" style={{ display: "contents" }}><Column offset={5} dir="up" /><Column offset={2} dir="down" /></div>
      </div>
      <form onSubmit={submit} className="rise" style={{ position: "relative", width: 400, maxWidth: "100%", padding: 32, borderRadius: 22, background: "rgba(11,16,32,0.72)", border: "1px solid var(--line)", backdropFilter: "blur(18px)", display: "flex", flexDirection: "column", gap: 14, boxShadow: "0 30px 80px rgba(0,0,0,0.5)" }}>
        <div style={{ textAlign: "center", marginBottom: 4 }}>
          <Logo size={34} />
          <h1 className="display" style={{ margin: "18px 0 4px", fontSize: 24, fontWeight: 600 }}>{mode === "in" ? "Welcome back" : "Create your account"}</h1>
          <div className="muted" style={{ fontSize: 13 }}>Your deadlines, bills and jobs. Sorted.</div>
        </div>
        <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required={SUPABASE_ENABLED} autoComplete="email" />
        <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required={SUPABASE_ENABLED} autoComplete="current-password" />
        {msg && <div style={{ color: "#ff9b9b", fontSize: 12.5 }}>{msg}</div>}
        <button className="btn primary" style={{ height: 46 }} disabled={busy}>{busy ? "One moment…" : mode === "in" ? "Sign in" : "Sign up"}</button>
        <div className="muted" style={{ textAlign: "center", fontSize: 12 }}>or</div>
        <button type="button" className="btn" style={{ height: 44 }} onClick={google}>Continue with Google</button>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="btn" style={{ flex: 1, height: 44 }} onClick={() => setMsg("Apple sign-in needs a paid Apple developer account, so it's off in this showcase.")}> Apple</button>
          <button type="button" className="btn" style={{ flex: 1, height: 44 }} onClick={() => setMsg("Phone sign-in needs an SMS provider, so it's off in this showcase.")}>Phone</button>
        </div>
        <button type="button" className="btn soft" style={{ height: 44 }} onClick={demo}>Try the demo, no sign-up</button>
        {SUPABASE_ENABLED && (
          <button type="button" className="muted" style={{ background: "none", border: 0, fontSize: 12.5, cursor: "pointer" }} onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
          </button>
        )}
      </form>
    </main>
  );
}
