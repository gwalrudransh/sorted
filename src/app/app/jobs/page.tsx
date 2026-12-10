"use client";
import { fmtDue } from "@/lib/dates";
import { useItems } from "@/lib/store/use";
import { JOB_STAGES, type JobStage } from "@/lib/types";

export default function Jobs() {
  const { items, update } = useItems();
  const jobs = items.filter((i) => i.kind === "job" && i.status !== "dismissed" && i.status !== "suggested");
  return (
    <div style={{ padding: "28px 32px" }}>
      <h1 className="display" style={{ margin: "0 0 16px", fontSize: 26 }}>💼 Jobs</h1>
      {jobs.length === 0 && <div className="muted">No applications yet. Paste a job email with “Add” and it will land here.</div>}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${JOB_STAGES.length},minmax(160px,1fr))`, gap: 12, overflowX: "auto" }}>
        {JOB_STAGES.map((st) => (
          <div key={st} className="card" style={{ gap: 8, animation: "none" }}>
            <h2 style={{ textTransform: "capitalize", fontSize: 13 }}>{st}</h2>
            {jobs.filter((j) => (j.jobStage ?? "applied") === st).map((j) => (
              <div key={j.id} style={{ background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: 10, fontSize: 13 }}>
                <b>{j.company ?? j.title}</b>
                <div className="muted" style={{ fontSize: 12 }}>{j.role ?? ""} {j.due ? `· ${fmtDue(j)}` : ""}</div>
                <select className="input" style={{ height: 30, marginTop: 6, fontSize: 12, padding: "0 6px" }} value={j.jobStage ?? "applied"} onChange={(e) => update(j.id, { jobStage: e.target.value as JobStage })}>
                  {JOB_STAGES.map((s) => <option key={s} value={s} style={{ color: "#000" }}>{s}</option>)}
                </select>
              </div>))}
          </div>))}
      </div>
    </div>
  );
}
