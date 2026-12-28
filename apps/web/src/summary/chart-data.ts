// Series del resumen y lo que dicen (puro): el título de cada gráfico es su conclusión.
import type { HistoryData } from '@ws/history';

/** Puntos por gráfico como máximo (se submuestrea la serie anual). */
const CHART_POINTS = 1500;
/** Desde qué fracción del máximo se considera que la serie "está en su máximo" (fraction). */
const AT_PEAK = 0.995;

export interface SummarySeries {
  readonly years: Float64Array;
  readonly population: Float64Array;
  readonly polities: Float64Array;
  /** Personas del estado más poblado. */
  readonly largest: Float64Array;
}

/** Del estado 1 a `seen`, siempre con el último. */
export function summarySeries(
  a: HistoryData['aggregates'],
  seen: number,
  yearAt: (k: number) => number,
): SummarySeries {
  const step = Math.max(1, Math.ceil(seen / CHART_POINTS));
  const ks: number[] = [];
  for (let k = seen; k >= 1; k -= step) ks.push(k);
  ks.reverse();
  const pick = (values: ArrayLike<number>) => Float64Array.from(ks, (k) => values[k] ?? 0);
  return {
    years: Float64Array.from(ks, yearAt),
    population: pick(a.population),
    polities: pick(a.polities),
    largest: pick(a.largestPolity),
  };
}

export interface Peak {
  readonly last: number;
  readonly max: number;
  readonly maxYear: number;
  readonly atPeak: boolean;
}

/** Dónde está la serie respecto de su máximo. */
export function peakOf(values: ArrayLike<number>, years: ArrayLike<number>): Peak {
  let at = 0;
  for (let i = 1; i < values.length; i++) if ((values[i] ?? 0) >= (values[at] ?? 0)) at = i;
  const last = values[values.length - 1] ?? 0;
  const max = values[at] ?? 0;
  return { last, max, maxYear: years[at] ?? 1, atPeak: last >= max * AT_PEAK };
}
