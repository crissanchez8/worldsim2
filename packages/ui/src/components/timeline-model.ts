// Cuentas de la línea de tiempo (puro). `k` = años completados desde el inicio, como en la historia.

export interface TimelineBand {
  readonly key: string;
  readonly from: number;
  readonly to: number;
  readonly label: string;
  /** Orden de la era: da su color. */
  readonly era: number;
}

/** Paso de cada tecla (años); ⇧ o Re Pág saltan de a mil. */
export const KEY_YEARS = { arrow: 100, page: 1000 } as const;

export const fraction = (k: number, end: number): number =>
  end > 0 ? Math.min(1, Math.max(0, k / end)) : 0;

/** Año bajo el puntero, sin pasar de lo ya simulado. */
export function yearAt(x: number, width: number, end: number, simulated: number): number {
  if (width <= 0) return 0;
  return Math.max(0, Math.min(simulated, Math.round((x / width) * end)));
}

/** Destino de una tecla; null si no es de la línea de tiempo. */
export function yearForKey(
  key: string,
  shift: boolean,
  k: number,
  simulated: number,
): number | null {
  const step = shift ? KEY_YEARS.page : KEY_YEARS.arrow;
  const target = {
    ArrowLeft: k - step,
    ArrowDown: k - step,
    ArrowRight: k + step,
    ArrowUp: k + step,
    PageDown: k - KEY_YEARS.page,
    PageUp: k + KEY_YEARS.page,
    Home: 0,
    End: simulated,
  }[key];
  return target === undefined ? null : Math.max(0, Math.min(simulated, target));
}
