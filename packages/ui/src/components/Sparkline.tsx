/** Tendencia mínima al lado de una cifra. Decorativa: la cifra y su nota dicen lo mismo en texto. */
export function Sparkline({
  values,
  width = 88,
  height = 24,
}: {
  readonly values: readonly number[];
  readonly width?: number;
  readonly height?: number;
}) {
  const PAD = 3;
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo || 1;
  const x = (i: number) => PAD + (i / Math.max(1, values.length - 1)) * (width - 2 * PAD);
  const y = (v: number) => height - PAD - ((v - lo) / span) * (height - 2 * PAD);
  const last = values[values.length - 1];
  if (last === undefined) return null;
  return (
    <svg width={width} height={height} aria-hidden="true" focusable="false">
      <polyline
        points={values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}
        fill="none"
        stroke="var(--color-control-border)"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <circle cx={x(values.length - 1)} cy={y(last)} r={2.5} fill="var(--color-accent)" />
    </svg>
  );
}
