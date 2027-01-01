// Parámetros del mundo y mundos que se rechazan (P3.11).
import { MapTypes } from '@ws/content';
import { describe, expect, it } from 'vitest';
import {
  atAge,
  PARAM_RANGES,
  requireHabitable,
  validateParams,
  type WorldParams,
  worldParams,
  type WorldProblem,
  WorldRejected,
} from './params';

const ok = worldParams({ seed: 1 });

function problemOf(run: () => void): WorldProblem | null {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof WorldRejected) return error.problem;
    throw error;
  }
}
const check = (change: Partial<WorldParams>) =>
  problemOf(() => {
    validateParams({ ...ok, ...change });
  });

describe('parámetros del mundo', () => {
  it('lo que no se pide toma el valor de siempre, y la tierra sugerida es la del tipo de mapa', () => {
    expect(ok).toEqual({
      seed: 1,
      size: 'medium',
      mapType: 'continents',
      landFraction: 0.3,
      worldAge: 0.5,
      temperature: 0,
      rainfall: 0,
    });
    for (const row of MapTypes.rows) {
      const p = worldParams({ seed: 1, mapType: row.key });
      expect(p.landFraction).toBe(row.defaultLandFraction);
      expect(check(p)).toBeNull();
    }
  });

  it('lo que se pide se respeta, también un cero', () => {
    const given = { seed: 9, size: 'small', mapType: 'fractal', landFraction: 0.5 };
    const climate = { worldAge: 0, temperature: -1, rainfall: 0.25 };
    expect(worldParams({ ...given, ...climate })).toEqual({ ...given, ...climate });
  });

  it('acepta los límites y rechaza lo que se pasa, diciendo cuál y cuánto', () => {
    for (const key of ['landFraction', 'worldAge', 'temperature', 'rainfall'] as const) {
      const [lo, hi] = PARAM_RANGES[key];
      expect(check({ [key]: lo })).toBeNull();
      expect(check({ [key]: hi })).toBeNull();
      for (const value of [lo - 0.01, hi + 0.01, Number.NaN]) {
        expect(check({ [key]: value })).toEqual({ code: 'param', param: key, value: `${value}` });
      }
    }
    for (const seed of [-1, 1.5, 2 ** 32]) {
      expect(check({ seed })).toEqual({ code: 'param', param: 'seed', value: `${seed}` });
    }
    expect(check({ size: 'huge' })).toEqual({ code: 'param', param: 'size', value: 'huge' });
    expect(check({ mapType: 'x' })).toEqual({ code: 'param', param: 'mapType', value: 'x' });
  });
});

describe('mundo habitable', () => {
  /** `good` provincias buenas entre `dry`, más `drowned` buenas que hoy están bajo el mar. */
  const world = (dry: number, good: number, drowned = 0) =>
    problemOf(() => {
      const n = dry + drowned;
      const habitability = Float32Array.from({ length: n + 1 }, (_, p) =>
        p === 0 ? 1 : p <= good || p > dry ? 0.31 : 0.29,
      );
      const floodYear = Int32Array.from({ length: n + 1 }, (_, p) => (p > dry ? -9000 : 0));
      requireHabitable(habitability, floodYear);
    });

  it('pide que 1 de cada 20 provincias sea buena para vivir', () => {
    expect(world(400, 20)).toBeNull();
    expect(world(400, 19)).toEqual({ code: 'uninhabitable', habitable: 19, minimum: 20 });
  });

  it('lo que hoy está bajo el mar no cuenta', () => {
    expect(world(400, 19, 50)).toEqual({ code: 'uninhabitable', habitable: 19, minimum: 20 });
  });
});

describe('edad del relieve', () => {
  it('en la edad media no cambia nada; a los lados llega a cada extremo', () => {
    const effect = { young: 1.3, old: 0.6 };
    expect(atAge(effect, 0.5)).toBe(1);
    expect(atAge(effect, 0)).toBeCloseTo(1.3, 12);
    expect(atAge(effect, 1)).toBeCloseTo(0.6, 12);
    expect(atAge(effect, 0.25)).toBeCloseTo(1.15, 12);
    expect(atAge(effect, 0.75)).toBeCloseTo(0.8, 12);
  });
});
