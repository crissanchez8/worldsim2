// Lo que hace la edad del mundo con el relieve (P3.11). Genera solo el relieve: es más rápido.
import { MapTypes, WorldSizes } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import { PLANET } from './config';
import { type WorldParams, worldParams } from './params';
import { buildTerrain } from './terrain';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 }); // L-017

const { width, height } = WorldSizes.byKey('small');

interface Relief {
  /** Altura media de la tierra (m). */
  readonly mean: number;
  /** Parte de la tierra sobre 2.000 m y parte del planeta que es tierra (fraction). */
  readonly high: number;
  readonly land: number;
}

const cache = new Map<string, Relief>();
function relief(seed: number, worldAge: number, mapType = 'continents'): Relief {
  const params: WorldParams = worldParams({ seed, size: 'small', mapType, worldAge });
  const key = JSON.stringify(params);
  let r = cache.get(key);
  if (!r) {
    const cellKm = PLANET.circumferenceKm / width;
    const t = buildTerrain(
      params,
      { width, height },
      cellKm,
      MapTypes.byKey(mapType),
      () => undefined,
    );
    let [sum, high, n] = [0, 0, 0];
    t.elevation.forEach((v, i) => {
      if (t.ocean[i]) return;
      sum += v;
      n++;
      if (v > 2000) high++;
    });
    r = { mean: sum / n, high: high / n, land: n / t.elevation.length };
    cache.set(key, r);
  }
  return r;
}

describe('edad del relieve', () => {
  it('las montañas de un mundo viejo subieron menos y los ríos las cavaron más', () => {
    for (const seed of [1, 2]) {
      const middle = relief(seed, 0.5);
      expect(relief(seed, 0).mean).toBeGreaterThan(1.25 * middle.mean);
      expect(relief(seed, 1).mean).toBeLessThan(0.7 * middle.mean);
    }
  });

  it('donde las alturas se ajustan a la parte pedida, un mundo viejo pide menos', () => {
    // En esta semilla el ajuste no está al tope: sin la edad, volvería a estirar lo gastado.
    const old = relief(9, 1, 'smallContinents');
    expect(old.high).toBeLessThan(0.65 * relief(9, 0.5, 'smallContinents').high);
  });

  it('la tierra pedida sale igual a cualquier edad', () => {
    for (const worldAge of [0, 1]) {
      expect(Math.abs(relief(1, worldAge).land / 0.3 - 1)).toBeLessThan(0.05);
    }
  });
});
