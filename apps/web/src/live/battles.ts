// Batallas que el mapa muestra a una fecha: las de los últimos años, cada vez más tenues.
import type { events } from '@ws/core';
import { BATTLES } from '../map/config';
import type { RecentBattle } from '../map/map-session';

/** `log[k − 1]` = eventos del año k. */
export function recentBattles(
  log: readonly (readonly events.GameEvent[])[],
  k: number,
  windowYears: number = BATTLES.windowYears,
): RecentBattle[] {
  // Una por provincia: la más nueva tapa a las anteriores.
  const byProvince = new Map<number, number>();
  for (let year = Math.max(1, k - windowYears + 1); year <= Math.min(k, log.length); year++) {
    for (const e of log[year - 1] ?? []) {
      if (e.type === 'battle.fought' && e.place?.kind === 'province')
        byProvince.set(e.place.id, 1 - (k - year) / windowYears);
    }
  }
  return [...byProvince].map(([province, recency]) => ({ province, recency }));
}
