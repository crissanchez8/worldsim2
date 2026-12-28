import type { events } from '@ws/core';
import { describe, expect, it } from 'vitest';
import { recentBattles } from './battles';

const at = (province: number, type = 'battle.fought') =>
  ({ type, place: { kind: 'province', id: province } }) as unknown as events.GameEvent;

describe('batallas recientes', () => {
  const log = [[at(1)], [], [at(2), at(9, 'war.declared')], [at(1)], [at(3)]];

  it('muestra las de la ventana, nunca las posteriores a la fecha', () => {
    expect(recentBattles(log, 4, 2)).toEqual([
      { province: 2, recency: 0.5 },
      { province: 1, recency: 1 },
    ]);
  });

  it('en una provincia con varias, cuenta la más nueva', () => {
    expect(recentBattles(log, 4, 10)).toContainEqual({ province: 1, recency: 1 });
    expect(recentBattles(log, 4, 10)).toHaveLength(2);
  });

  it('al principio no hay nada', () => {
    expect(recentBattles(log, 0)).toEqual([]);
  });
});
