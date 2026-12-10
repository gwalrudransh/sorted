export function Card({ emoji, title, color, children, style, right }: { emoji: string; title: string; color: string; children: React.ReactNode; style?: React.CSSProperties; right?: React.ReactNode }) {
  return (
    <section className="card" style={{ background: `linear-gradient(180deg,${color}1A,rgba(255,255,255,0.03) 55%)`, border: `1px solid ${color}38`, boxShadow: `inset 0 2px 0 ${color}AA`, ...style }}>
      <h2><span>{emoji}</span><span style={{ flex: 1 }}>{title}</span>{right}</h2>
      {children}
    </section>
  );
}
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="muted" style={{ fontSize: 13, padding: "6px 0" }}>{children}</div>;
