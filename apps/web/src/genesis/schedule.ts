// Qué cuadro se ve y cuánto dura (P3.12): cada uno aparece apenas está; si llegan dos muy seguidos, el
// primero se queda un momento y los del medio se saltean. Nunca demora la generación.
import type { GenesisAct } from './frames';

/** Tiempo mínimo a la vista (ms): las placas un poco más, porque son lo primero y cambian todo. */
const SHOWN_MS = { plates: 600, other: 350 } as const;

export interface Clock {
  readonly now: () => number;
  /** Corre `run` dentro de `ms`; devuelve cómo cancelarlo. */
  readonly after: (ms: number, run: () => void) => () => void;
}

/** Devuelve `offer(act)`: muestra ese acto ahora o apenas el que está a la vista cumpla su tiempo. */
export function createSchedule(show: (act: GenesisAct) => void, clock: Clock) {
  let freeAt = -Infinity;
  let waiting: GenesisAct | null = null;
  let cancel: (() => void) | null = null;
  const present = (act: GenesisAct) => {
    waiting = null;
    show(act);
    freeAt = clock.now() + (act === 'plates' ? SHOWN_MS.plates : SHOWN_MS.other);
  };
  return (act: GenesisAct): void => {
    waiting = act;
    const left = freeAt - clock.now();
    if (left <= 0) {
      cancel?.();
      cancel = null;
      present(act);
    } else {
      cancel ??= clock.after(left, () => {
        cancel = null;
        if (waiting) present(waiting);
      });
    }
  };
}
