// Simple horizontal bar chart (no chart library needed). items = [{ label, n }]
export default function Bars({ title, items, format }) {
  const max = Math.max(1, ...items.map((i) => Number(i.n)));
  return (
    <div className="card">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <div className="muted">No data yet.</div>
      ) : (
        <div className="bars">
          {items.map((i) => (
            <div className="bar" key={i.label}>
              <div className="label" title={i.label}>{i.label}</div>
              <div className="track">
                <div className="fill" style={{ width: `${(Number(i.n) / max) * 100}%` }} />
              </div>
              <div className="val">{format ? format(Number(i.n)) : Number(i.n).toLocaleString('en-IN')}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
