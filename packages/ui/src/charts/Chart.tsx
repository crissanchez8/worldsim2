// Gráficos del Design System (P2.6) sobre uPlot (D54). Un solo marco para las tres formas: título
// que concluye, unidad, leyenda desde dos series, lectura con mouse o flechas y vista de tabla. El
// texto lo pone la app (i18n); los colores salen de los tokens y siguen a la serie, no a su orden.
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { Button } from '../components/Button';
import { COLOR, SERIES_COLOR } from '../tokens';
import css from './Chart.module.css';
import { moveCursor, sampleIndices, stack } from './chart-model';

export interface ChartSeries {
  readonly key: string;
  readonly label: string;
  readonly values: ArrayLike<number>;
  /** Posición en `SERIES_COLOR`; por defecto, la de la lista. Fijarla si las series se filtran. */
  readonly color?: number;
}

export interface ChartProps {
  readonly kind: 'line' | 'area' | 'bars';
  /** La conclusión ("La población se duplica después del hierro"), no el tema. */
  readonly title: string;
  /** Qué se mide y en qué unidad. */
  readonly subtitle: string;
  readonly x: ArrayLike<number>;
  readonly xLabel: string;
  readonly series: readonly ChartSeries[];
  readonly formatX: (x: number) => string;
  /** Valor completo, para la lectura y la tabla. */
  readonly formatValue: (value: number) => string;
  /** Valor corto, para el eje y la etiqueta final. */
  readonly formatAxis: (value: number) => string;
  readonly viewLabels: { readonly table: string; readonly chart: string };
  /** Alto del dibujo (px). */
  readonly height?: number;
}

const TABLE_ROWS = 24;
const FONT = '12px "Schibsted Grotesk Variable", sans-serif';
const AXIS = {
  xSpace: 96,
  ySpace: 40,
  xSize: 28,
  /** Alto que se reserva arriba para que la etiqueta final no se corte. */
  padTop: 14,
  bar: { ratio: 0.72, maxPx: 24 },
} as const;
const LINE_PX = 2;
const DOT_PX = 4;

const colorOf = (s: ChartSeries, i: number): string =>
  SERIES_COLOR[(s.color ?? i) % SERIES_COLOR.length] ?? COLOR.ink;

export function Chart({
  kind,
  title,
  subtitle,
  x,
  xLabel,
  series,
  formatX,
  formatValue,
  formatAxis,
  viewLabels,
  height = 200,
}: ChartProps) {
  if (series.length > SERIES_COLOR.length)
    throw new Error(`gráfico: ${series.length} series; el resto va agrupado en "otros"`);
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const plot = useRef<uPlot | null>(null);
  const [cursor, setCursor] = useState<{ idx: number; left: number; width: number } | null>(null);
  const [table, setTable] = useState(false);
  // Las funciones de formato cambian en cada render: el dibujo las lee de acá y no se rearma.
  const format = useRef({ formatX, formatAxis });
  useEffect(() => {
    format.current = { formatX, formatAxis };
    plot.current?.redraw();
  }, [formatX, formatAxis]);

  const shape = `${kind}|${series.map((s, i) => `${s.key}:${colorOf(s, i)}`).join('|')}`;

  useEffect(() => {
    const el = box.current;
    if (!el || table) return;
    const tops = kind === 'area' ? stack(series.map((s) => s.values)) : null;
    // En área apilada uPlot pinta en orden: de la suma mayor a la menor.
    const drawn = series.map((s, i) => ({ s, i }));
    if (tops) drawn.reverse();
    const values = (i: number) => tops?.[i] ?? Array.from(series[i]?.values ?? []);
    const axisStyle = {
      stroke: COLOR.inkMuted,
      font: FONT,
      grid: { stroke: COLOR.rule, width: 1 },
      ticks: { show: false },
    };
    const endLabels = (u: uPlot) => {
      if (kind !== 'line') return;
      const { ctx } = u;
      const dpr = uPlot.pxRatio;
      const last = x.length - 1;
      ctx.save();
      ctx.font = FONT.replace('12px', `600 ${12 * dpr}px`);
      ctx.textAlign = 'right';
      series.forEach((s, i) => {
        const v = s.values[last];
        if (v === undefined) return;
        const px = u.valToPos(x[last] ?? 0, 'x', true);
        const py = u.valToPos(v, 'y', true);
        ctx.beginPath();
        ctx.arc(px, py, (DOT_PX + 2) * dpr, 0, 2 * Math.PI);
        ctx.fillStyle = COLOR.surface;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, DOT_PX * dpr, 0, 2 * Math.PI);
        ctx.fillStyle = colorOf(s, i);
        ctx.fill();
        if (series.length > 1) return;
        const text = format.current.formatAxis(v);
        ctx.lineWidth = 4 * dpr;
        ctx.strokeStyle = COLOR.surface;
        // Sobre lo más alto de la línea debajo del texto: en una serie que baja no la pisa.
        const left = px - ctx.measureText(text).width - 4 * dpr;
        let top = py;
        for (let j = last; j >= 0 && u.valToPos(x[j] ?? 0, 'x', true) >= left; j--)
          top = Math.min(top, u.valToPos(s.values[j] ?? 0, 'y', true));
        ctx.strokeText(text, px, top - 10 * dpr);
        ctx.fillStyle = COLOR.ink;
        ctx.fillText(text, px, top - 10 * dpr);
      });
      ctx.restore();
    };
    const bars = uPlot.paths.bars?.({ size: [AXIS.bar.ratio, AXIS.bar.maxPx], align: 0 });
    const u = new uPlot(
      {
        width: Math.max(200, el.clientWidth),
        height,
        padding: [AXIS.padTop, 8, 0, 0],
        legend: { show: false },
        cursor: {
          y: false,
          drag: { x: false, y: false },
          points: { size: 9, width: 2, stroke: COLOR.surface },
        },
        scales: {
          x: { time: false, ...(kind === 'bars' && { range: barRange }) },
          y: { range: (_u, _lo, hi) => [0, hi > 0 ? hi * 1.04 : 1] },
        },
        series: [
          {},
          ...drawn.map(({ s, i }) => ({
            label: s.label,
            points: { show: false },
            ...(kind === 'line'
              ? { stroke: colorOf(s, i), width: LINE_PX }
              : { stroke: COLOR.surface, width: kind === 'area' ? 1.5 : 0, fill: colorOf(s, i) }),
            ...(kind === 'bars' && bars && { paths: bars }),
          })),
        ],
        axes: [
          {
            ...axisStyle,
            grid: { show: false },
            space: AXIS.xSpace,
            size: AXIS.xSize,
            values: (_u, splits) => splits.map((v) => format.current.formatX(v)),
          },
          {
            ...axisStyle,
            space: AXIS.ySpace,
            // uPlot llama una vez con `labels` null, aunque sus tipos digan que no.
            size: (self, labels) => {
              const longest = Math.max(
                0,
                ...((labels as string[] | null) ?? []).map((l) => l.length),
              );
              return self.ctx.measureText('0'.repeat(longest)).width / uPlot.pxRatio + 14;
            },
            values: (_u, splits) => splits.map((v) => format.current.formatAxis(v)),
          },
        ],
        hooks: {
          draw: [endLabels],
          setCursor: [
            (self) => {
              const { idx, left } = self.cursor;
              setCursor(
                idx === null || idx === undefined || left === undefined || left < 0
                  ? null
                  : { idx, left: left + self.over.offsetLeft, width: self.width },
              );
            },
          ],
        },
      },
      [Array.from(x), ...drawn.map(({ i }) => values(i))],
      el,
    );
    plot.current = u;
    const observer = new ResizeObserver(() => {
      u.setSize({ width: Math.max(200, el.clientWidth), height });
    });
    observer.observe(el);
    // La fuente puede llegar después del primer dibujo.
    void document.fonts.ready.then(() => {
      if (plot.current === u) u.redraw(false, true);
    });
    return () => {
      observer.disconnect();
      u.destroy();
      plot.current = null;
      setCursor(null);
    };
    // `shape` resume las series: con los mismos datos y colores no se rearma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, x, ...series.map((s) => s.values), height, table]);

  const onKeyDown = (e: KeyboardEvent) => {
    const u = plot.current;
    if (!u) return;
    if (e.key === 'Escape') {
      u.setCursor({ left: -10, top: -10 });
      return;
    }
    const idx = moveCursor(e.key, cursor?.idx ?? null, x.length);
    if (idx === null) return;
    e.preventDefault();
    e.stopPropagation();
    u.setCursor({ left: u.valToPos(x[idx] ?? 0, 'x'), top: 10 });
  };

  const readout = cursor && {
    x: formatX(x[cursor.idx] ?? 0),
    // En área apilada, el orden de la lectura es el de la pila, de arriba hacia abajo.
    rows: (kind === 'area' ? [...series].reverse() : series).map((s) => ({
      key: s.key,
      label: s.label,
      color: colorOf(s, series.indexOf(s)),
      value: formatValue(s.values[cursor.idx] ?? 0),
    })),
  };

  return (
    <figure className={css['chart']} aria-labelledby={titleId}>
      <figcaption className={css['caption']}>
        <span id={titleId} className={css['title']}>
          {title}
        </span>
        <span className={css['subtitle']}>{subtitle}</span>
      </figcaption>
      {series.length > 1 && (
        <ul className={css['legend']} data-kind={kind}>
          {series.map((s, i) => (
            <li key={s.key}>
              <span style={{ background: colorOf(s, i) }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      {table ? (
        <div className={css['tableBox']} tabIndex={0} role="region" aria-labelledby={titleId}>
          <table className={css['table']}>
            <thead>
              <tr>
                <th scope="col">{xLabel}</th>
                {series.map((s) => (
                  <th key={s.key} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sampleIndices(x.length, TABLE_ROWS).map((i) => (
                <tr key={i}>
                  <th scope="row">{formatX(x[i] ?? 0)}</th>
                  {series.map((s) => (
                    <td key={s.key}>{formatValue(s.values[i] ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className={css['plot']}
          role="img"
          tabIndex={0}
          aria-labelledby={titleId}
          onKeyDown={onKeyDown}
        >
          <div ref={box} />
          {readout && (
            <div
              className={css['readout']}
              style={
                cursor.left > cursor.width / 2
                  ? { right: cursor.width - cursor.left + 12 }
                  : { left: cursor.left + 12 }
              }
            >
              <p>{readout.x}</p>
              <ul>
                {readout.rows.map((r) => (
                  <li key={r.key}>
                    <span style={{ background: r.color }} />
                    <strong>{r.value}</strong>
                    {series.length > 1 && r.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <p className="visually-hidden" role="status">
        {readout && [readout.x, ...readout.rows.map((r) => `${r.label}: ${r.value}`)].join('. ')}
      </p>
      <div className={css['foot']}>
        <Button
          variant="quiet"
          size="compact"
          icon={table ? 'chart' : 'table'}
          onClick={() => {
            setTable((v) => !v);
          }}
        >
          {table ? viewLabels.chart : viewLabels.table}
        </Button>
      </div>
    </figure>
  );
}

/** Media barra de aire a cada lado: la primera y la última no se cortan. */
function barRange(u: uPlot, lo: number, hi: number): uPlot.Range.MinMax {
  const xs = u.data[0];
  const gap = xs.length > 1 ? (hi - lo) / (xs.length - 1) : 1;
  return [lo - gap / 2, hi + gap / 2];
}
