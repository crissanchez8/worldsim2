import { describe, expect, it } from 'vitest';
import type { GenesisAct } from './frames';
import { createSchedule } from './schedule';

/** Reloj de mentira: avanza a mano y corre lo que vence. */
function fakeClock() {
  let now = 0;
  let timers: { readonly at: number; readonly run: () => void }[] = [];
  return {
    now: () => now,
    after: (ms: number, run: () => void) => {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
    advance: (ms: number) => {
      now += ms;
      const due = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      for (const t of due) t.run();
    },
  };
}

describe('createSchedule', () => {
  const setup = () => {
    const clock = fakeClock();
    const shown: [GenesisAct, number][] = [];
    return { clock, shown, offer: createSchedule((act) => shown.push([act, clock.now()]), clock) };
  };

  it('muestra en el acto si el anterior ya se vio lo suficiente', () => {
    const { clock, shown, offer } = setup();
    offer('climate');
    clock.advance(500);
    offer('rivers');
    expect(shown).toEqual([
      ['climate', 0],
      ['rivers', 500],
    ]);
  });

  it('si llegan seguidos, el primero dura y los del medio se saltean', () => {
    const { clock, shown, offer } = setup();
    offer('climate');
    clock.advance(100);
    offer('rivers');
    clock.advance(100);
    offer('biomes');
    expect(shown).toHaveLength(1);
    clock.advance(150);
    expect(shown).toEqual([
      ['climate', 0],
      ['biomes', 350],
    ]);
  });

  it('las placas se quedan más', () => {
    const { clock, shown, offer } = setup();
    offer('plates');
    offer('mountains');
    clock.advance(599);
    expect(shown).toHaveLength(1);
    clock.advance(1);
    expect(shown.at(-1)).toEqual(['mountains', 600]);
  });
});
