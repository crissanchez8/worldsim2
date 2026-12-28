// Preparación de datos de los gráficos (pura).

/** Suma acumulada por serie: `out[i]` = borde superior de la serie i. */
export function stack(series: readonly ArrayLike<number>[]): number[][] {
  const out: number[][] = [];
  series.forEach((values, i) => {
    const below = out[i - 1];
    out.push(Array.from(values, (v, j) => v + (below?.[j] ?? 0)));
  });
  return out;
}

/** Filas de la vista de tabla: hasta `limit`, repartidas, siempre con la primera y la última. */
export function sampleIndices(length: number, limit: number): number[] {
  if (length <= limit) return Array.from({ length }, (_, i) => i);
  const last = length - 1;
  return Array.from({ length: limit }, (_, i) => Math.round((i / (limit - 1)) * last));
}

/** Índice siguiente al mover el cursor con el teclado; null = la tecla no es del gráfico. */
export function moveCursor(key: string, idx: number | null, length: number): number | null {
  const last = length - 1;
  const at = idx ?? last;
  /** Con flechas se recorre en ~50 pasos: con miles de años, de a uno no se llega nunca. */
  const step = Math.max(1, Math.round(length / 50));
  const target = { ArrowLeft: at - step, ArrowRight: at + step, Home: 0, End: last }[key];
  return target === undefined ? null : Math.max(0, Math.min(last, target));
}
