"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Card, Empty } from "@/components/Card";
import { ItemRow } from "@/components/ItemRow";
import { bucketOf, daysUntil, fmtDue, parseDue, toDueString, weekdayName } from "@/lib/dates";
import { getStore } from "@/lib/store";
import { homeBoxes, useProfile } from "@/lib/profile";
import { useItems } from "@/lib/store/use";
import type { Item } from "@/lib/types";

export default function Today() {
  const { items, loaded, update } = useItems();
  const { profile } = useProfile();
  const boxes = homeBoxes(profile);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<AskResult | null>(null);
  const [asking, setAsking] = useState(false);

  const active = useMemo(() => items.filter((i) => i.status === "active"), [items]);
  const open = active.filter((i) => i.due);
  const overdue = open.filter((i) => bucketOf(i) === "overdue");
  const today = open.filter((i) => bucketOf(i) === "today");
  const week = open.filter((i) => bucketOf(i) === "week");
  const bills = active.filter((i) => i.kind === "bill");
  const waiting = active.filter((i) => i.kind === "job" && (i.jobStage ?? "applied") === "applied");
  const promises = items.filter((i) => (i.kind === "promise" || i.kind === "reply") && i.status === "done");
  const priorities = [...open].sort((a, b) => parseDue(a.due!).getTime() - parseDue(b.due!).getTime()).slice(0, 3);
  const countdowns = open.filter((i) => ["deadline", "appointment"].includes(i.kind) && daysUntil(i.due!) >= 0).slice(0, 3);
  const trip = active.find((i) => /trip|flight|train|travel|hotel/i.test(i.title));
  const review = items.filter((i) => i.status === "suggested").length;
  const busy = Array.from({ length: 7 }, (_, n) => {
    const d = new Date(); d.setDate(d.getDate() + n);
    return { label: n === 0 ? "Today" : weekdayName(d.getDay()), n: open.filter((i) => daysUntil(i.due!) === n).length };
  });
  const maxBusy = Math.max(1, ...busy.map((b) => b.n));

  const toggle = (i: Item) => update(i.id, i.status === "done" ? { status: "active", completedAt: null } : { status: "done", completedAt: new Date().toISOString() });
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setAsking(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, today: toDueString(new Date()), items: items.filter((i) => i.status === "active"), sources: await getStore().listSources() }),
      });
      setAnswer(await res.json());
    } catch { setAnswer({ error: "Couldn't reach Sorted." }); }
    setAsking(false);
  }

  const briefParts = [
    overdue.length ? `${overdue.length} overdue` : null,
    today.length ? `${today.length} due today` : "nothing due today",
    week.length ? `${week.length} more this week` : null,
  ].filter(Boolean).join(", ");

  return (
    <div style={{ padding: "28px 32px 60px", display: "grid", gridTemplateColumns: "minmax(0,1fr) 330px", gap: 20, alignItems: "start" }} className="home">
      <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ flex: 1 }}>
            <h1 className="display" style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em" }}>{greet}{profile.name ? `, ${profile.name}` : ""} 👋</h1>
            <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</div>
          </div>
          {review > 0 && <Link href="/app/review" className="btn">📥 {review} to review</Link>}
          <button className="btn primary" onClick={() => window.dispatchEvent(new Event("sorted:add"))}>＋ Add email, PDF or note</button>
        </div>

        <div className="gb"><div style={{ borderRadius: 14, background: "#0f1630", padding: "16px 18px", display: "flex", gap: 14, alignItems: "center" }}>
          <span style={{ fontSize: 26 }}>🌤️</span>
          <div><div className="display" style={{ fontWeight: 600, fontSize: 15 }}>Your daily brief</div>
            <div style={{ fontSize: 13.5, color: "#d4d7ea", marginTop: 2 }}>{loaded ? (active.length ? `${briefParts}.` : "You're all clear. Add something to get started.") : "Loading…"}</div></div>
        </div></div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 16 }}>
          <Card emoji="🔥" title="Overdue" color="#FF9B9B" right={<span className="muted" style={{ fontSize: 12 }}>{overdue.length}</span>}><List onDone={toggle} list={overdue} empty="Nothing overdue 🎉" /></Card>
          <Card emoji="☀️" title="Today" color="#FCD34D" right={<span className="muted" style={{ fontSize: 12 }}>{today.length}</span>}><List onDone={toggle} list={today} empty="A clear day" /></Card>
          <Card emoji="📅" title="This week" color="#8B92FF" right={<span className="muted" style={{ fontSize: 12 }}>{week.length}</span>}><List onDone={toggle} list={week} empty="Nothing else this week" /></Card>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {boxes.money && (
            <Card emoji="💸" title="Money due & subscriptions" color="#5EEAD4">
              <List onDone={toggle} list={bills} empty="No bills coming up" />
            </Card>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Card emoji="⏳" title="Waiting on others" color="#FDBA74"><List onDone={toggle} list={waiting} empty="Not waiting on anyone" /></Card>
            <Card emoji="🏆" title="Promises kept" color="#6EE7A8">
              <div className="display" style={{ fontSize: 30, fontWeight: 700 }}>{promises.length}</div>
              <div className="muted" style={{ fontSize: 12.5 }}>replies and promises you&apos;ve followed through on</div>
            </Card>
          </div>
        </div>

        {boxes.jobs && (
          <Card emoji="💼" title="Job applications" color="#6EE7A8" right={<Link href="/app/jobs" className="muted" style={{ fontSize: 12 }}>Open</Link>}>
            <List onDone={toggle} list={active.filter((i) => i.kind === "job")} empty="No applications yet. Paste a job email to start." />
          </Card>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Card emoji="✨" title="Ask Sorted" color="#C9B8F5">
          <form onSubmit={ask} style={{ display: "flex", gap: 8 }}>
            <input className="input" style={{ height: 38, fontSize: 13 }} placeholder="What's due this week?" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn sm" style={{ height: 38 }} disabled={asking}>{asking ? "…" : "Ask"}</button>
          </form>
          {answer && (answer.error ? <Empty>{answer.error}</Empty> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{answer.answer}</div>
              {answer.steps?.length ? <div className="muted" style={{ fontSize: 11 }}>🔧 {answer.steps.map((s) => s.tool).join(" → ")} · {answer.engine}</div> : null}
              {answer.citations?.length ? <div style={{ fontSize: 11.5 }}>{answer.citations.map((c, n) => <div key={n} className="muted" title={c.quote}>📎 {c.title}</div>)}</div> : null}
            </div>))}
        </Card>
        <Card emoji="🎯" title="Priorities" color="#F9A8D4">
          {priorities.length ? priorities.map((i, n) => <div key={i.id} className="row" style={n === 0 ? { borderTop: 0 } : undefined}><b className="display" style={{ color: "#F9A8D4" }}>{n + 1}</b><div style={{ flex: 1, fontSize: 13.5 }}>{i.title}</div><span className="muted" style={{ fontSize: 11.5 }}>{fmtDue(i)}</span></div>) : <Empty>Nothing yet</Empty>}
        </Card>
        <Card emoji="⏱️" title="Countdowns" color="#A5B4FC">
          {countdowns.length ? countdowns.map((i, n) => <div key={i.id} className="row" style={n === 0 ? { borderTop: 0 } : undefined}><b className="display" style={{ fontSize: 22, minWidth: 34, color: "#A5B4FC" }}>{daysUntil(i.due!)}</b><div style={{ flex: 1, fontSize: 13 }}>{i.title}<div className="muted" style={{ fontSize: 11 }}>days to go</div></div></div>) : <Empty>No upcoming deadlines</Empty>}
        </Card>
        <Card emoji="✈️" title="Next trip" color="#7DD3FC">
          {trip ? <div><div style={{ fontSize: 14, fontWeight: 600 }}>{trip.title}</div><div className="muted" style={{ fontSize: 12 }}>{fmtDue(trip)}</div></div> : <Empty>No trips found in your messages</Empty>}
        </Card>
        <Card emoji="📊" title="Busy days ahead" color="#F0ABFC">
          <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 80 }}>
            {busy.map((b, n) => <div key={n} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <div style={{ width: "100%", height: Math.max(4, (b.n / maxBusy) * 54), borderRadius: 4, background: b.n >= 3 ? "#F0ABFC" : "rgba(240,171,252,0.45)" }} />
              <span className="muted" style={{ fontSize: 10 }}>{b.label.slice(0, 3)}</span></div>)}
          </div>
        </Card>
      </div>
    </div>
  );
}

function List({ list, empty, onDone }: { list: Item[]; empty: string; onDone: (i: Item) => void }) {
  return list.length ? (
    <div>
      {list.slice(0, 5).map((i, n) => <ItemRow key={i.id} item={i} first={n === 0} onDone={onDone} />)}
      {list.length > 5 && <div className="muted" style={{ fontSize: 12, paddingTop: 6 }}>+{list.length - 5} more</div>}
    </div>
  ) : <Empty>{empty}</Empty>;
}

interface AskResult { error?: string; answer?: string; engine?: string; steps?: { tool: string }[]; citations?: { title: string; quote: string }[] }
