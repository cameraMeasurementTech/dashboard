/**
 * Mini line chart for score history (values in [0, 1]).
 */
export function ScoreSparkline({
  values,
  className = "",
}: {
  values: number[];
  className?: string;
}) {
  const w = 64;
  const h = 22;
  const pad = 2;

  if (values.length === 0) {
    return <span className={`spark-empty ${className}`.trim()} title="No history yet — refresh after more snapshots">—</span>;
  }

  let pts = [...values];
  if (pts.length === 1) {
    pts = [pts[0], pts[0]];
  }

  const vmin = Math.min(...pts);
  const vmax = Math.max(...pts);
  const span = vmax - vmin || 1e-9;

  const coords = pts.map((v, i) => {
    const x = pad + (i / Math.max(pts.length - 1, 1)) * (w - 2 * pad);
    const y = pad + (1 - (v - vmin) / span) * (h - 2 * pad);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const points = coords.join(" ");

  return (
    <svg
      className={`score-sparkline ${className}`.trim()}
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        points={points}
      />
    </svg>
  );
}
