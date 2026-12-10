export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="display" style={{ fontSize: size, fontWeight: 700, letterSpacing: "-0.03em", color: "var(--ink)" }}>
      sorted<span style={{ color: "var(--accent)" }}>.</span>
    </span>
  );
}
