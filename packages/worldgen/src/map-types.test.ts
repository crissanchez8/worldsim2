// Cada tipo de mapa tiene su forma (P3.11): se mide la costa, sin generar el mundo entero.
import { MapTypes } from '@ws/content';
import { math } from '@ws/core';
import { describe, expect, it, vi } from 'vitest';
import { CRUST, PLANET } from './config';
import { coastDistance, type Crust, createCrust } from './crust';
import { createPlates } from './plates';

vi.setConfig({ testTimeout: 60_000 }); // L-017

const g = { width: 512, height: 256 };
const cellKm = PLANET.circumferenceKm / g.width;
const heightKm = g.height * cellKm;
const SEEDS = [1, 2, 3, 4, 5, 6];

interface Shape {
  readonly crust: Crust;
  /** km a la costa; positivo en tierra. */
  readonly coast: Float32Array;
  readonly landShare: number;
  /** Parte de la tierra en la masa más grande (fraction). */
  readonly largest: number;
  /** Largo de la costa sobre la raíz de la superficie (ratio): cuánto se recorta. */
  readonly raggedness: number;
}

function shapeOf(seed: number, key: string): Shape {
  const type = MapTypes.byKey(key);
  const land = type.defaultLandFraction;
  const crust = createCrust(seed, type, createPlates(seed, type.plates, heightKm), heightKm, land);
  const coast = coastDistance(seed, g, cellKm, type, crust, land);
  const n = coast.length;
  const isLand = (i: number) => (coast[i] ?? 0) > 0;
  const east = (i: number) => (i % g.width === g.width - 1 ? i + 1 - g.width : i + 1);
  const west = (i: number) => (i % g.width === 0 ? i + g.width - 1 : i - 1);
  const seen = new Uint8Array(n);
  let [cells, edges, largest] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (!isLand(i)) continue;
    cells++;
    if (!isLand(east(i))) edges++;
    if (i + g.width < n && !isLand(i + g.width)) edges++;
    if (seen[i]) continue;
    seen[i] = 1;
    const stack = [i];
    let size = 0;
    for (let c = stack.pop(); c !== undefined; c = stack.pop()) {
      size++;
      for (const j of [east(c), west(c), c + g.width, c - g.width]) {
        if (j < 0 || j >= n || seen[j] || !isLand(j)) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    largest = Math.max(largest, size);
  }
  return {
    crust,
    coast,
    landShare: cells / n,
    largest: largest / cells,
    raggedness: edges / Math.sqrt(cells),
  };
}

const cache = new Map<string, Shape[]>();
function shapes(key: string): Shape[] {
  let all = cache.get(key);
  if (!all) {
    all = SEEDS.map((seed) => shapeOf(seed, key));
    cache.set(key, all);
  }
  return all;
}
const mean = (key: string, f: (s: Shape) => number) =>
  shapes(key).reduce((sum, s) => sum + f(s), 0) / SEEDS.length;

describe('tipos de mapa', () => {
  it('los seis dan la tierra pedida', () => {
    expect(MapTypes.rows).toHaveLength(6);
    for (const { key, defaultLandFraction } of MapTypes.rows) {
      for (const s of shapes(key)) expect(s.landShare).toBeCloseTo(defaultLandFraction, 2);
    }
  });

  it('pangea y mar interior son casi una sola masa; los continentes chicos, ninguna domina', () => {
    expect(mean('pangaea', (s) => s.largest)).toBeGreaterThan(0.75);
    expect(mean('inlandSea', (s) => s.largest)).toBeGreaterThan(0.75);
    expect(mean('smallContinents', (s) => s.largest)).toBeLessThan(0.4);
    expect(mean('smallContinents', (s) => s.largest)).toBeLessThan(
      0.7 * mean('continents', (s) => s.largest),
    );
  });

  it('la pangea junta los continentes a menos de la mitad de distancia', () => {
    const type = MapTypes.byKey('pangaea');
    /** Distancia media entre continentes (km), con la pangea y con los mismos repartidos. */
    const apart = (layout: 'cluster' | 'spread') => {
      let [sum, pairs] = [0, 0];
      for (const seed of SEEDS) {
        const plates = createPlates(seed, type.plates, heightKm);
        const { continents } = createCrust(seed, { ...type, layout }, plates, heightKm, 0.3);
        continents.forEach((a, k) => {
          for (const b of continents.slice(0, k)) {
            const dx = Math.abs(a.x - b.x) % PLANET.circumferenceKm;
            sum += math.hypot(Math.min(dx, PLANET.circumferenceKm - dx), a.y - b.y);
            pairs++;
          }
        });
      }
      return sum / pairs;
    };
    expect(apart('cluster')).toBeLessThan(0.5 * apart('spread'));
  });

  it('el fractal tiene mucha más costa que los continentes; los continentes chicos, no', () => {
    const smooth = mean('continents', (s) => s.raggedness);
    expect(mean('fractal', (s) => s.raggedness)).toBeGreaterThan(1.7 * smooth);
    expect(mean('smallContinents', (s) => s.raggedness)).toBeLessThan(1.3 * smooth);
  });

  it('el mar interior existe siempre, y la tierra lo rodea', () => {
    for (const { crust, coast } of shapes('inlandSea')) {
      const sea = crust.inlandSea;
      if (!sea) throw new Error('sin mar interior');
      const land = (km: number, kmY: number, angle: number) => {
        const x = Math.floor((sea.x + km * math.cos(angle)) / cellKm + g.width) % g.width;
        const y = Math.floor((sea.y + kmY * math.sin(angle)) / cellKm);
        return (coast[y * g.width + x] ?? 0) > 0 ? 1 : 0;
      };
      let [ring, middle] = [0, 0];
      const steps = 180;
      for (let k = 0; k < steps; k++) {
        const angle = (math.TAU * k) / steps;
        ring += land(CRUST.ringLongKm, CRUST.ringShortKm, angle);
        middle += land(sea.long / 2, sea.short / 2, angle);
      }
      expect(ring / steps).toBeGreaterThan(0.75);
      expect(middle / steps).toBeLessThan(0.1);
    }
    for (const key of ['continents', 'pangaea', 'fractal']) {
      for (const { crust } of shapes(key)) expect(crust.inlandSea).toBeUndefined();
    }
  });
});
