"use client";
import { useState } from "react";
import { ItemRow } from "@/components/ItemRow";
import { useItems } from "@/lib/store/use";

export default function Search() {
  const { items } = useItems();
  const [q, setQ] = useState("");
  const t = q.trim().toLowerCase();
  const res = t ? items.filter((i) => [i.title, i.sourceQuote, i.company, i.role, i.kind].some((s) => s?.toLowerCase().includes(t))) : [];
  return (
    <div style={{ padding: "28px 32px", maxWidth: 780 }}>
      <h1 className="display" style={{ margin: "0 0 16px", fontSize: 26 }}>🔎 Search</h1>
      <input className="input" autoFocus placeholder="Search everything: deadlines, bills, companies, quotes…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card" style={{ marginTop: 16 }}>
        {!t ? <div className="muted">Type to search.</div> : res.length ? res.map((i, n) => <ItemRow key={i.id} item={i} first={n === 0} />) : <div className="muted">No matches.</div>}
      </div>
    </div>
  );
}
