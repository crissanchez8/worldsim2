import { describe, expect, it } from 'vitest';
import { computeHydrology, Water } from './hydrology';
import { type Grid, neighbor } from './raster';

const g: Grid = { width: 32, height: 32 };
const n = g.width * g.height;
const CELL_KM = 40;
const at = (x: number, y: number) => y * g.width + x;

/** Tierra que baja hacia el sur (mar abajo) con una cubeta de 5×5 en el medio. */
function basinWorld(rainMm: number, temperatureC: number) {
  const elevation = new Float32Array(n);
  const ocean = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % g.width;
    const y = (i - x) / g.width;
    // Lomas de norte a sur: encauzan los ríos y tienen laderas que las crecidas no alcanzan.
    elevation[i] = (g.height - y) * 20 + ((x * 7) % 5) + (x % 8 === 0 ? 200 : 0);
    if (y >= 28) {
      elevation[i] = -100;
      ocean[i] = 1;
    }
  }
  for (let y = 12; y < 17; y++) {
    for (let x = 12; x < 17; x++) elevation[at(x, y)] = 60 + Math.abs(x - 14) + Math.abs(y - 14);
  }
  const hydro = computeHydrology(
    1,
    g,
    elevation,
    ocean,
    new Float32Array(n).fill(temperatureC),
    new Float32Array(n).fill(rainMm),
    CELL_KM,
  );
  return { elevation, ocean, ...hydro };
}

const count = (water: Uint8Array, kind: number) => water.filter((v) => v === kind).length;

describe('computeHydrology · lagos por balance de agua', () => {
  it('con lluvia de sobra, la cubeta es un lago dulce que desagua en el mar', () => {
    const w = basinWorld(1500, 10);
    expect(w.water[at(14, 14)]).toBe(Water.lake);
    expect(count(w.water, Water.salt)).toBe(0);
    // Toda el agua del lago está a un mismo nivel.
    const levels = new Set<number>();
    w.water.forEach((v, i) => v === Water.lake && levels.add(w.elevation[i] ?? 0));
    expect(levels.size).toBe(1);
  });

  it('en el desierto, el mismo pozo es un lago salado sin salida y más chico', () => {
    const wet = basinWorld(1500, 10);
    const dry = basinWorld(120, 25);
    expect(dry.water[at(14, 14)]).toBe(Water.salt);
    expect(count(dry.water, Water.lake)).toBe(0);
    expect(count(dry.water, Water.salt)).toBeLessThan(count(wet.water, Water.lake));
  });

  it('el caudal que llega al mar es la escorrentía menos lo que evaporan los lagos', () => {
    const w = basinWorld(1500, 10);
    let coast = 0;
    for (let x = 0; x < g.width; x++) coast += w.flow[at(x, 27)] ?? 0;
    const m3s = (mm: number) => (mm * CELL_KM * CELL_KM * 1000) / (365.25 * 86_400);
    // Escorrentía a 10 °C: 0,5 − 0,12 = 38 %; el lago gana lluvia y pierde 800 mm por año.
    const lake = count(w.water, Water.lake);
    const land = 28 * g.width - lake;
    const expected = land * m3s(1500 * 0.38) + lake * m3s(1500 - 800);
    expect(Math.abs(coast / expected - 1)).toBeLessThan(0.01);
  });

  it('las crecidas llegan a la orilla baja del río, no a la ladera ni al agua', () => {
    const w = basinWorld(800, 5);
    let flooded = 0;
    for (let i = 0; i < n; i++) {
      if ((w.floodplain[i] ?? 0) === 0) continue;
      flooded++;
      expect(w.water[i]).toBe(Water.land);
      if ((w.riverOrder[i] ?? 0) > 0) continue;
      const lowRiver = [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
        const j = neighbor(g, i, k);
        if (j < 0 || (w.riverOrder[j] ?? 0) === 0) return false;
        return (w.elevation[i] ?? 0) - (w.elevation[j] ?? 0) < 25;
      });
      expect(lowRiver, `celda ${i}`).toBe(true);
    }
    expect(flooded).toBeGreaterThan(0);
  });
});

describe('computeHydrology · orden de Strahler', () => {
  it('sube solo cuando se juntan dos ríos del mismo orden', () => {
    const w = basinWorld(1500, 10);
    const up: number[][] = Array.from({ length: n }, () => []);
    const DX = [1, 1, 0, -1, -1, -1, 0, 1];
    const DY = [0, 1, 1, 1, 0, -1, -1, -1];
    for (let i = 0; i < n; i++) {
      const k = w.flowDir[i] ?? 255;
      if (k > 7 || !(w.riverOrder[i] ?? 0)) continue;
      const x = i % g.width;
      const j = i - x + (DY[k] ?? 0) * g.width + ((x + (DX[k] ?? 0) + g.width) % g.width);
      up[j]?.push(w.riverOrder[i] ?? 0);
    }
    let joined = 0;
    for (let i = 0; i < n; i++) {
      const o = w.riverOrder[i] ?? 0;
      if (w.water[i] === Water.ocean || o === 0) continue;
      const inflows = up[i] ?? [];
      const max = Math.max(0, ...inflows);
      const ties = inflows.filter((v) => v === max).length;
      expect(o).toBe(max === 0 ? 1 : ties > 1 ? max + 1 : max);
      if (ties > 1) joined++;
    }
    expect(joined).toBeGreaterThan(0);
  });
});
