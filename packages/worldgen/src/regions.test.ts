// Semillas y crecimiento de regiones (P3.10) sobre un plano sin obstáculos.
import { describe, expect, it, vi } from 'vitest';
import { type Grid, wrapDx } from './raster';
import { assignRegions, placeSeeds } from './regions';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const g: Grid = { width: 256, height: 128 };
const n = g.width * g.height;
const all = Int32Array.from({ length: n }, (_, i) => i);
const column = (i: number) => i % g.width;

function apart(a: number, b: number): { readonly dx: number; readonly dy: number } {
  const dx = Math.abs(wrapDx(g.width, column(a), column(b)));
  return { dx, dy: Math.abs((a - column(a) - (b - column(b))) / g.width) };
}

/** Distancia de cada celda a su semilla más cercana. */
function gaps(seeds: Int32Array): number[] {
  return Array.from(all, (i) =>
    Math.min(
      ...Array.from(seeds, (s) => {
        const { dx, dy } = apart(i, s);
        return Math.sqrt(dx * dx + dy * dy);
      }),
    ),
  );
}

describe('placeSeeds', () => {
  it('da la cantidad pedida, con separación mínima y sin huecos', () => {
    const target = 200;
    const seeds = placeSeeds(g, { target, candidates: all, seed: 7, sub: 1 });
    expect(Math.abs(seeds.length / target - 1)).toBeLessThan(0.06);
    let closest = Infinity;
    seeds.forEach((a, k) => {
      for (const b of seeds.subarray(k + 1)) {
        const { dx, dy } = apart(a, b);
        closest = Math.min(closest, Math.sqrt(dx * dx + dy * dy));
      }
    });
    // Donde entraba otra semilla, entró: ningún punto queda más lejos que la separación mínima.
    expect(Math.max(...gaps(seeds))).toBeLessThanOrEqual(closest);
    expect(closest).toBeGreaterThan(0.6 * Math.sqrt(n / target));
  });

  it('donde las regiones son 4 veces más grandes hay 4 veces menos semillas', () => {
    const west = (i: number) => column(i) < g.width / 2;
    const seeds = placeSeeds(g, {
      target: 300,
      candidates: all,
      size: (c) => (west(c) ? 4 : 1),
      seed: 7,
      sub: 1,
    });
    const inWest = seeds.filter(west).length;
    const ratio = (seeds.length - inWest) / inWest;
    expect(ratio).toBeGreaterThan(3);
    expect(ratio).toBeLessThan(5);
  });

  it('prefiere las celdas de mejor calidad', () => {
    const quality = Float32Array.from(all, (i) => (column(i) % 8 === 0 ? 1 : 0));
    const share = (seeds: Int32Array) =>
      seeds.filter((c) => quality[c] === 1).length / seeds.length;
    const opts = { target: 150, candidates: all, seed: 7, sub: 1 };
    expect(share(placeSeeds(g, opts))).toBeLessThan(0.25);
    expect(share(placeSeeds(g, { ...opts, quality }))).toBeGreaterThan(0.8);
  });

  it('otra seed, otras semillas; la misma, las mismas', () => {
    const at = (seed: number) => [...placeSeeds(g, { target: 50, candidates: all, seed, sub: 1 })];
    expect(at(1)).toEqual(at(1));
    expect(at(1)).not.toEqual(at(2));
  });
});

describe('assignRegions', () => {
  it('con costo parejo, cada celda es de su semilla más cercana', () => {
    const seeds = placeSeeds(g, { target: 40, candidates: all, seed: 3, sub: 1 });
    const owner = new Uint16Array(n);
    expect(assignRegions(g, seeds, owner, new Uint8Array(n).fill(1))).toBe(seeds.length);
    // Pasos de 5 en recto y 7 en diagonal.
    const steps = (a: number, b: number) => {
      const { dx, dy } = apart(a, b);
      return 5 * Math.max(dx, dy) + 2 * Math.min(dx, dy);
    };
    let wrong = 0;
    for (const i of all) {
      const own = steps(i, seeds[(owner[i] ?? 0) - 1] ?? 0);
      if (own > Math.min(...Array.from(seeds, (s) => steps(i, s)))) wrong++;
    }
    expect(wrong).toBe(0);
  });

  it('no cruza lo intransitable, y lo que quedó sin semilla recibe la suya', () => {
    // Dos franjas separadas por muros; la única semilla está en la primera.
    const wall = (i: number) => column(i) === 0 || column(i) === 128;
    const passable = Uint8Array.from(all, (i) => (wall(i) ? 0 : 1));
    const owner = new Uint16Array(n);
    expect(assignRegions(g, Int32Array.of(64), owner, passable)).toBe(2);
    expect(owner[64]).toBe(1);
    expect(owner[200]).toBe(2);
    expect(owner[128]).toBe(0);
  });
});
