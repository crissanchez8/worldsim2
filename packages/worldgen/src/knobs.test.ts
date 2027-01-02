// Edad, temperatura y lluvia del mundo (P3.11): lo que cambia, para qué lado, y lo que no cambia.
import { Biomes } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import { createGridWorld, hashWorldStatic, type WorldParams, WorldRejected } from './index';
import { CLIMATE_SWING } from './config';
import { world } from './test-worlds';
import { Water } from './hydrology';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 }); // L-017

function landMean(change: Partial<WorldParams>, f: (i: number) => number): number {
  const { water } = world(change).raster;
  let [sum, n] = [0, 0];
  for (let i = 0; i < water.length; i++) {
    if (water[i] !== Water.land) continue;
    sum += f(i);
    n++;
  }
  return sum / n;
}
describe('edad del relieve', () => {
  it('la selva de un mundo viejo tiene el suelo más lavado', () => {
    const jungle = Biomes.indexOf('tropicalForest');
    const fertility = (worldAge: number) => {
      const r = world({ worldAge }).raster;
      let [sum, n] = [0, 0];
      for (let i = 0; i < r.biome.length; i++) {
        if (r.biome[i] !== jungle || r.water[i] !== Water.land) continue;
        sum += r.fertility[i] ?? 0;
        n++;
      }
      return sum / n;
    };
    expect(fertility(0)).toBeGreaterThan(1.1 * fertility(0.5));
    expect(fertility(0.5)).toBeGreaterThan(1.05 * fertility(1));
  });
});

describe('temperatura y lluvia del mundo', () => {
  it('no tocan el relieve', () => {
    const { elevation } = world().raster;
    const other = world({ temperature: -1, rainfall: 1 }).raster.elevation;
    // Contar es mucho más rápido que un `toEqual` de medio millón de celdas.
    expect(elevation.reduce((n, v, i) => n + (v === other[i] ? 0 : 1), 0)).toBe(0);
  });

  it('la temperatura corre todo el planeta lo que dice, y el frío agranda los hielos', () => {
    const at = (temperature: number) => {
      const r = world({ temperature }).raster;
      return {
        celsius: landMean({ temperature }, (i) => r.temperature[i] ?? 0),
        ice: landMean({ temperature }, (i) => r.ice[i] ?? 0),
      };
    };
    const [cold, mild, hot] = [at(-1), at(0), at(1)];
    expect(hot.celsius - mild.celsius).toBeCloseTo(CLIMATE_SWING.temperatureC, 1);
    expect(mild.celsius - cold.celsius).toBeCloseTo(CLIMATE_SWING.temperatureC, 1);
    expect(cold.ice).toBeGreaterThan(1.2 * mild.ice);
    expect(mild.ice).toBeGreaterThan(1.2 * hot.ice);
  });

  it('la lluvia cambia lo que dice', () => {
    const rain = (rainfall: number) => {
      const r = world({ rainfall }).raster;
      return landMean({ rainfall }, (i) => r.precipitation[i] ?? 0);
    };
    expect(rain(1) / rain(0)).toBeCloseTo(1 + CLIMATE_SWING.rainfall, 1);
    expect(rain(-1) / rain(0)).toBeCloseTo(1 - CLIMATE_SWING.rainfall, 1);
  });
});

describe('mundos imposibles', () => {
  it('un planeta helado y seco se rechaza con el motivo y los números', () => {
    const bad = { mapType: 'continents', landFraction: 0.8, temperature: -1, rainfall: -1 };
    try {
      world(bad);
      expect.unreachable('se tenía que rechazar');
    } catch (error) {
      expect(error).toBeInstanceOf(WorldRejected);
      const { problem } = error as WorldRejected;
      if (problem.code !== 'uninhabitable') throw error;
      expect(problem.habitable).toBeLessThan(problem.minimum);
      expect(problem.minimum).toBeGreaterThan(10);
    }
  });
});

describe('huella del mundo', () => {
  it('cada parámetro nuevo entra en el hash', () => {
    const base = createGridWorld({ seed: 1, width: 8, height: 4 });
    const hashes = [{}, { worldAge: 0.25 }, { temperature: 0.2 }, { rainfall: 0.25 }].map((c) =>
      hashWorldStatic({ ...base, params: { ...base.params, ...c } }),
    );
    expect(new Set(hashes).size).toBe(4);
    expect(hashes[0]).toBe(base.hash);
  });
});
