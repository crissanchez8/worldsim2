import { describe, expect, it } from 'vitest';
import { erode, relaxSlopes } from './erosion';
import { Router } from './routing';
import type { Grid } from './raster';

const g: Grid = { width: 64, height: 32 };
const n = g.width * g.height;
const CELL_KM = 40;

/** Isla con mar arriba y abajo, y una cuenca cerrada en el medio. */
function island(): { h: Float64Array; ocean: Uint8Array; basin: number } {
  const h = new Float64Array(n);
  const ocean = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % g.width;
    const y = (i - x) / g.width;
    const inland = Math.min(y, g.height - 1 - y) - 3;
    // Ondulación irregular pero fija: sin empates ni simetrías.
    h[i] = inland * 60 + ((x * 37 + y * 101) % 29);
    if (inland < 0) {
      h[i] = -500;
      ocean[i] = 1;
    }
  }
  const basin = 16 * g.width + 20;
  // Fondo empinado: si se cavara bajo el agua, se notaría.
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      h[basin + dy * g.width + dx] = 120 + 60 * (dx * dx + dy * dy);
    }
  }
  // Meseta pareja: el agua la cruza sin que sea una cuenca.
  for (let y = 14; y < 19; y++) for (let x = 40; x < 45; x++) h[y * g.width + x] = 2000;
  return { h, ocean, basin };
}

describe('Router · red de drenaje', () => {
  it('toda la tierra llega al mar, cada celda después de su desagüe y sin que el nivel suba', () => {
    const { h, ocean } = island();
    const r = new Router(g, 1);
    r.route(h, ocean);
    const position = new Int32Array(n).fill(-1);
    for (let p = 0; p < r.count; p++) position[r.order[p] ?? 0] = p;
    let land = 0;
    for (let i = 0; i < n; i++) {
      if (ocean[i]) continue;
      land++;
      expect(position[i]).toBeGreaterThanOrEqual(0);
      const j = r.receiver[i] ?? -1;
      if (j < 0) continue;
      expect(position[j]).toBeLessThan(position[i] ?? 0);
      expect(r.level[j]).toBeLessThanOrEqual(r.level[i] ?? 0);
    }
    expect(r.count).toBe(land);
  });

  it('el agua de toda la tierra se conserva hasta la costa', () => {
    const { h, ocean } = island();
    const r = new Router(g, 1);
    r.route(h, ocean);
    const acc = Float64Array.from(ocean, (o) => (o ? 0 : 1));
    const land = acc.reduce((a, b) => a + b, 0);
    r.accumulate(acc);
    let mouths = 0;
    for (let i = 0; i < n; i++) if (!ocean[i] && (r.receiver[i] ?? -1) < 0) mouths += acc[i] ?? 0;
    expect(mouths).toBe(land);
  });

  it('una cuenca cerrada se llena hasta su salida más baja y desborda por una sola celda', () => {
    const { h, ocean, basin } = island();
    const r = new Router(g, 1);
    r.route(h, ocean);
    const spill = r.spill[basin] ?? -1;
    expect(spill).toBeGreaterThanOrEqual(0);
    expect(r.level[basin]).toBe(h[spill]);
    for (let i = 0; i < n; i++) {
      if (ocean[i]) continue;
      expect((r.spill[i] ?? -1) >= 0).toBe((r.level[i] ?? 0) > (h[i] ?? 0));
    }
  });
});

describe('erode · los ríos cavan y depositan', () => {
  const flat = new Float64Array(g.height).fill(1);
  const step = { iterations: 9, time: 0.3 };

  it('conserva la masa: lo que pierde la tierra (más lo que sube) es lo que llega al mar', () => {
    const { h, ocean } = island();
    const rise = Float64Array.from(ocean, (o) => (o ? 0 : 200));
    const sum = (f: Float64Array) => f.reduce((a, v, i) => (ocean[i] ? a : a + v), 0);
    const before = sum(h) + sum(rise) * step.time;
    const { delivered } = erode(1, g, CELL_KM, h, ocean, rise, flat, step);
    const km3PerM = (CELL_KM * CELL_KM) / 1000;
    const toSea = delivered.reduce((a, b) => a + b, 0) / km3PerM;
    expect(toSea).toBeGreaterThan(0);
    expect(before - sum(h)).toBeCloseTo(toSea, 4);
  });

  it('bajo un lago nadie cava: el sedimento cierra la misma parte del hueco en todo el fondo', () => {
    const { h, ocean, basin } = island();
    const router = new Router(g, 1);
    router.route(h, ocean);
    const before = Float64Array.from(h);
    erode(1, g, CELL_KM, h, ocean, new Float64Array(n), flat, { iterations: 1, time: 0.05 });
    const closed = [0, 2, -2, g.width, -2 * g.width].map((d) => {
      const i = basin + d;
      const was = before[i] ?? 0;
      return ((h[i] ?? 0) - was) / ((router.level[i] ?? 0) - was);
    });
    expect(closed[0]).toBeGreaterThan(0);
    for (const c of closed) expect(c).toBeCloseTo(closed[0] ?? 0, 9);
  });

  it('donde llueve menos se cava menos', () => {
    const lost = (rain: number) => {
      const { h, ocean } = island();
      const rows = new Float64Array(g.height).fill(rain);
      const { delivered } = erode(1, g, CELL_KM, h, ocean, new Float64Array(n), rows, step);
      return delivered.reduce((a, b) => a + b, 0);
    };
    expect(lost(0.2)).toBeLessThan(lost(1) * 0.8);
  });

  it('en un mundo más gastado los ríos cavan más; sin decir nada, lo de siempre', () => {
    const lost = (...carving: [] | [number]) => {
      const { h, ocean } = island();
      const still = new Float64Array(n);
      const { delivered } = erode(1, g, CELL_KM, h, ocean, still, flat, step, ...carving);
      return delivered.reduce((a, b) => a + b, 0);
    };
    expect(lost(1)).toBe(lost());
    expect(lost(2)).toBeGreaterThan(1.2 * lost());
    expect(lost(0.5)).toBeLessThan(0.8 * lost());
  });

  it('el derrumbe baja el escalón y conserva la masa', () => {
    const h = new Float64Array(n);
    h[10 * g.width + 5] = 9000;
    relaxSlopes(g, CELL_KM, h, new Uint8Array(n), 5);
    expect(h[10 * g.width + 5]).toBeLessThan(9000);
    expect(h.reduce((a, b) => a + b, 0)).toBeCloseTo(9000, 6);
  });
});
