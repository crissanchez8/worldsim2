// Rótulos del mapa (maqueta de P3.13): dibuja con `MAP_LABEL` lo que ubicó el motor de rótulos. En la
// app es una capa 2D propia (D79); acá, un SVG encima de la imagen.
import { MapSymbol, type MapSymbolName } from '@ws/ui/icons';
import { MAP, MAP_LABEL } from '@ws/ui/tokens';
import { useId } from 'react';

export interface PlacedLabel {
  readonly kind: string;
  readonly text: string;
  readonly size: number;
  readonly tracking: number;
  /** Curva que sigue el rótulo (px). */
  readonly path?: readonly (readonly number[])[];
  /** Posición de un rótulo recto, al lado de su símbolo (px). */
  readonly x?: number;
  readonly y?: number;
  readonly anchor?: string;
}
export interface PlacedSymbol {
  readonly x: number;
  readonly y: number;
  readonly name: string;
}

const FAMILY = { ui: 'var(--font-ui)', reading: 'var(--font-reading)' } as const;
/** El halo de los rótulos grandes lleva más filete que el de los chicos (px). */
const HALO = { large: 4, small: 3, from: 15 } as const;

/** Curva suave por los puntos, estirada en las puntas para que no se pierda ninguna letra. */
function curve(points: readonly (readonly number[])[], extra: number): string {
  const p = points.map(([x = 0, y = 0]) => [x, y] as const);
  const stretch = (a: readonly [number, number], b: readonly [number, number]) => {
    const length = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    return [
      a[0] + ((a[0] - b[0]) / length) * extra,
      a[1] + ((a[1] - b[1]) / length) * extra,
    ] as const;
  };
  const [first, second, last, before] = [p[0], p[1], p.at(-1), p.at(-2)];
  if (!first || !second || !last || !before) return '';
  const all = [stretch(first, second), ...p, stretch(last, before)];
  return all.reduce((d, [x, y], i) => {
    const next = all[i + 1];
    if (i === 0) return `M${x} ${y}`;
    return next ? `${d}Q${x} ${y} ${(x + next[0]) / 2} ${(y + next[1]) / 2}` : `${d}L${x} ${y}`;
  }, '');
}

export function MapLabels({
  labels,
  symbols = [],
}: {
  readonly labels: readonly PlacedLabel[];
  readonly symbols?: readonly PlacedSymbol[];
}) {
  const id = useId();
  return (
    <>
      {symbols.map((s) => (
        <g key={`${s.x}-${s.y}`} transform={`translate(${s.x - 8} ${s.y - 8})`}>
          <MapSymbol name={s.name as MapSymbolName} />
        </g>
      ))}
      {labels.map((l, i) => {
        // Los ríos todavía no tienen estilo propio: usan el de las cordilleras, en color de agua.
        const river = l.kind === 'river';
        const style = MAP_LABEL[(river ? 'range' : l.kind) as keyof typeof MAP_LABEL];
        const text = {
          fill: river || l.kind === 'sea' ? MAP.label.water : MAP.label.ink,
          stroke: MAP.label.halo,
          strokeOpacity: 0.8,
          strokeWidth: l.size > HALO.from ? HALO.large : HALO.small,
          strokeLinejoin: 'round',
          paintOrder: 'stroke',
          dominantBaseline: 'central',
          style: {
            fontFamily: FAMILY[style.family],
            fontStyle: style.italic ? 'italic' : 'normal',
            fontWeight: style.weight,
            fontSize: l.size,
            letterSpacing: `${l.tracking}em`,
          },
        } as const;
        const key = `${l.kind}-${l.text}-${i}`;
        if (!l.path)
          return (
            <text key={key} x={l.x} y={l.y} textAnchor={l.anchor as 'start'} {...text}>
              {l.text}
            </text>
          );
        return (
          <g key={key}>
            <path id={`${id}-${i}`} d={curve(l.path, l.size)} fill="none" />
            <text textAnchor="middle" {...text}>
              <textPath href={`#${id}-${i}`} startOffset="50%">
                {l.text}
              </textPath>
            </text>
          </g>
        );
      })}
    </>
  );
}
