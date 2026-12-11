"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { AddModal } from "./AddModal";
import { useItems } from "@/lib/store/use";
import { readProfile } from "@/lib/profile";

const NAV: [string, string, string][] = [
  ["/app", "☀️", "Today"], ["/app/agent", "🤖", "AI Agent"], ["/app/activity", "🧾", "Activity log"], ["/app/review", "📥", "Review"],
  ["/app/calendar", "📅", "Calendar"], ["/app/jobs", "💼", "Jobs"], ["/app/search", "🔎", "Search"],
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const { items } = useItems();
  const review = items.filter((i) => i.status === "suggested").length;

  useEffect(() => {
    if (!readProfile().onboarded) router.replace("/onboarding");
  }, [router, path]);

  useEffect(() => {
    const open = () => setAdding(true);
    window.addEventListener("sorted:add", open);
    return () => window.removeEventListener("sorted:add", open);
  }, []);

  const link = (href: string, e: string, label: string, badge?: number) => {
    const on = href === "/app" ? path === "/app" : path.startsWith(href);
    return (
      <Link key={href} href={href} style={{ display: "flex", alignItems: "center", gap: 10, height: 40, padding: "0 12px", borderRadius: 10, fontSize: 14, fontWeight: 500, color: on ? "var(--ink)" : "#c5c9e0", background: on ? "rgba(139,146,255,0.16)" : "transparent" }}>
        <span>{e}</span><span style={{ flex: 1 }}>{label}</span>
        {badge ? <span style={{ background: "#ff9b9b", color: "#0b1020", borderRadius: 9, padding: "0 7px", fontSize: 11, fontWeight: 700 }}>{badge}</span> : null}
      </Link>
    );
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", position: "relative" }}>
      <div className="glow g1" style={{ position: "fixed" }} /><div className="glow g2" style={{ position: "fixed" }} />
      <aside style={{ position: "sticky", top: 0, height: "100vh", width: 230, flex: "none", padding: 18, display: "flex", flexDirection: "column", gap: 4, borderRight: "1px solid var(--line)", background: "rgba(11,16,32,0.6)", backdropFilter: "blur(10px)", zIndex: 2 }}>
        <div style={{ padding: "6px 12px 18px" }}><Logo size={24} /></div>
        {NAV.map(([h, e, l]) => link(h, e, l, l === "Review" ? review : undefined))}
        <Link href="/app/add-task" style={{ display: "flex", alignItems: "center", gap: 10, height: 40, padding: "0 12px", borderRadius: 10, border: "1px dashed rgba(139,146,255,0.45)", color: "#a5abff", fontSize: 14, fontWeight: 500, marginTop: 8 }}>
          <span>＋</span>Add Task
        </Link>
        <div style={{ flex: 1 }} />
        {link("/app/settings", "⚙️", "Settings")}
      </aside>
      <div style={{ flex: 1, minWidth: 0, position: "relative", zIndex: 1 }}>{children}</div>
      {adding && <AddModal onClose={() => setAdding(false)} />}
    </div>
  );
}
