// Símbolos cartográficos propios (P2.7): tinta con filete blanco, dibujados en 16 × 16 para leerse
// a tamaño real sobre cualquier relleno. Los usan la leyenda, el teletipo y el mapa (P2.11).
import type { ReactNode } from 'react';
import {
  BATTLE_SEGMENTS,
  BATTLE_STROKE,
  CAPITAL_BANDS,
  SETTLEMENT_BANDS,
  type SymbolBands,
} from '../tokens/symbol';

const INK = 'var(--map-symbol-ink)';
const HALO = 'var(--map-symbol-halo)';
const BATTLE = 'var(--map-symbol-battle)';

/** Figura de tinta con el filete blanco por fuera. */
const solid = (d: string, fill = INK) => (
  <path
    d={d}
    fill={fill}
    stroke={HALO}
    strokeWidth={2}
    strokeLinejoin="round"
    paintOrder="stroke"
  />
);
/** Trazo de tinta con el filete blanco por debajo. */
const line = (d: string, color = INK, width = 1.6) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={HALO} strokeWidth={width + 2} />
    <path d={d} stroke={color} strokeWidth={width} />
  </g>
);
/** Asentamientos y capital: los mismos anillos que dibuja el shader del mapa. */
const bands = (b: SymbolBands | undefined) => {
  if (!b) return null;
  const disc = (r: number, fill: string) =>
    r > 0 &&
    (b.shape === 'circle' ? (
      <circle cx={8} cy={8} r={r} fill={fill} />
    ) : (
      <path d={`M${8 - r} ${8 - r}h${2 * r}v${2 * r}h${-2 * r}z`} fill={fill} />
    ));
  return (
    <>
      {disc(b.outer, HALO)}
      {disc(b.ring, INK)}
      {b.inner < b.ring && disc(b.inner, HALO)}
      {b.inner < b.ring && disc(b.core, INK)}
    </>
  );
};
const [VILLAGE, TOWN, CITY, GREAT_CITY, METROPOLIS] = SETTLEMENT_BANDS;

const mirror = ([x0, y0, x1, y1]: (typeof BATTLE_SEGMENTS)[number]) =>
  `M${8 + x0} ${8 + y0}L${8 + x1} ${8 + y1}M${8 - x0} ${8 + y0}L${8 - x1} ${8 + y1}`;

const SYMBOLS = {
  /** Asentamientos: crecen y pasan de círculo abierto a lleno; la metrópolis suma un anillo. */
  village: bands(VILLAGE),
  town: bands(TOWN),
  city: bands(CITY),
  greatCity: bands(GREAT_CITY),
  metropolis: bands(METROPOLIS),
  capital: bands(CAPITAL_BANDS),
  temple: solid(
    'M8 2.2 13.6 6v1.4H2.4V6zM3.8 8.4h1.9v3.4H3.8zM7 8.4h2v3.4H7zM10.3 8.4h1.9v3.4h-1.9zM2.6 12.6h10.8v1.6H2.6z',
  ),
  port: line(
    'M8 5.4v8M4.8 8h6.4M2.8 9.6c.4 2.6 2.4 3.9 5.2 3.9s4.8-1.3 5.2-3.9M8 5.4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
    INK,
    1.4,
  ),
  ruin: line(
    'M3 13.4h10M4.4 13V6.4M7 13V9.2M11.4 13V3.4M4.4 6.4l2-1.4M11.4 3.4l-2.2 1.8',
    INK,
    1.5,
  ),
  wonder: solid('m8 1.8 1.9 4 4.3.5-3.2 3 .9 4.4L8 11.5l-3.9 2.2.9-4.4-3.2-3 4.3-.5z'),
  battle: line(BATTLE_SEGMENTS.map(mirror).join(''), BATTLE, BATTLE_STROKE.ink),
  siege: (
    <>
      <circle
        cx={8}
        cy={8}
        r={6}
        fill={HALO}
        stroke={BATTLE}
        strokeWidth={1.5}
        strokeDasharray="2.6 2.1"
      />
      <path d="M5.8 5.8h4.4v4.4H5.8z" fill={INK} />
    </>
  ),
  army: solid('M3 4.2h10v7.6H3z'),
  fleet: solid('M2 10.2h12l-2 3.4H4zM7.2 2.2v7L3 9.2zM8.6 3.8v5.4h4z'),
  epidemic: line(
    'M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 2v3M8 11v3M2 8h3M11 8h3M3.8 3.8l2.1 2.1M10.1 10.1l2.1 2.1M12.2 3.8l-2.1 2.1M5.9 10.1l-2.1 2.1',
    INK,
    1.3,
  ),
} as const satisfies Record<string, ReactNode>;

export type MapSymbolName = keyof typeof SYMBOLS;
export const MAP_SYMBOL_NAMES = Object.keys(SYMBOLS) as MapSymbolName[];
/** Símbolo por nivel de asentamiento, en el orden del contenido (0 aldea … 4 metrópolis). */
export const SETTLEMENT_SYMBOLS = ['village', 'town', 'city', 'greatCity', 'metropolis'] as const;

export function MapSymbol({
  name,
  size = 16,
}: {
  readonly name: MapSymbolName;
  readonly size?: number;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      style={{ flex: 'none' }}
    >
      {SYMBOLS[name]}
    </svg>
  );
}
