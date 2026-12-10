import { Suspense } from "react";
import { Shell } from "@/components/Shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell>
      <Suspense fallback={<div className="muted" style={{ padding: 32 }}>Loading…</div>}>{children}</Suspense>
    </Shell>
  );
}
