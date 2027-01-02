// Mar, ríos y hielo del final de la glaciación (P3.9), sobre rásters dibujados a mano.
import { describe, expect, it } from 'vitest';
import { DEGLACIATION } from './config';
import {
  exposedShelf,
  extendRivers,
  floodYearOf,
  iceCover,
  LOWEST_SEA_M,
  meltedShare,
  seaLevelAt,
} from './deglaciation';
import { Water } from './hydrology';
import { NO_DIR } from './raster';

const g = { width: 8, height: 8 };
const n = g.width * g.height;
const S = 2;

describe('nivel del mar', () => {
  it('pasa por los puntos de la curva, nunca baja y queda en el de hoy', () => {
    for (const [year, meters] of DEGLACIATION.seaLevel) expect(seaLevelAt(year)).toBe(meters);
    expect(seaLevelAt(-20000)).toBe(LOWEST_SEA_M);
    expect(seaLevelAt(1900)).toBe(0);
    for (let year = -12000; year < 1900; year++) {
      expect(seaLevelAt(year + 1)).toBeGreaterThanOrEqual(seaLevelAt(year));
    }
  });

  it('hacia el 10.000 a.C. está donde lo midieron en Tahití: entre −62 y −55 m', () => {
    expect(seaLevelAt(-10000)).toBeGreaterThanOrEqual(-62);
    expect(seaLevelAt(-10000)).toBeLessThanOrEqual(-55);
  });

  it('una tierra se inunda el primer año en que el mar la supera; la de hoy, nunca', () => {
    for (const meters of [-79.5, -62, -40.3, -10, -3, -0.2]) {
      const year = floodYearOf(meters);
      expect(seaLevelAt(year)).toBeGreaterThan(meters);
      expect(seaLevelAt(year - 1)).toBeLessThanOrEqual(meters);
    }
    expect([0, 12].map(floodYearOf)).toEqual([0, 0]);
  });

  it('el deshielo va de 0 a 1 con el mar', () => {
    expect(meltedShare(-12000)).toBe(0);
    expect(meltedShare(-9500)).toBeCloseTo(1 - 55 / 80, 10);
    expect(meltedShare(1900)).toBe(1);
  });
});

describe('plataforma en seco', () => {
  /** Tierra en las dos filas de arriba; después el fondo baja 20 m por fila. */
  const elevation = Float32Array.from({ length: n }, (_, i) => 30 - 20 * Math.floor(i / g.width));
  const water = Uint8Array.from(elevation, (e) => (e < 0 ? Water.ocean : Water.land));
  const exposed = exposedShelf(elevation, water);

  it('es lo que hoy está bajo el mar y no llegaba a cubrir el de entonces', () => {
    const rows = Array.from({ length: g.height }, (_, y) => exposed[y * g.width]);
    expect(rows).toEqual([0, 0, 1, 1, 1, 1, 0, 0]);
  });

  it('un río sigue por ella hasta la costa de entonces con todo su caudal', () => {
    const flow = new Float32Array(n);
    const flowDir = new Uint8Array(n).fill(NO_DIR);
    const mouth = 2 * g.width + 3;
    flow[mouth] = 500; // lo que llega de tierra a la boca de hoy
    extendRivers(g, elevation, water, exposed, flow, flowDir);
    let i = mouth;
    for (let row = 2; row <= 5; row++) {
      expect(Math.floor(i / g.width)).toBe(row);
      expect(flow[i]).toBeGreaterThanOrEqual(500);
      const k = flowDir[i] ?? NO_DIR;
      expect([S - 1, S, S + 1]).toContain(k);
      i += g.width + (k === S ? 0 : k === S - 1 ? 1 : -1);
    }
    expect(exposed[i]).toBe(0);
    // Fuera de la plataforma no cambia el desagüe.
    expect(flowDir[0]).toBe(NO_DIR);
    expect(flowDir[7 * g.width]).toBe(NO_DIR);
  });

  it('una cuenca cerrada junta sus ríos en el punto más hondo', () => {
    const height = new Float32Array(n).fill(50);
    const pit = [27, 28, 29];
    for (const c of pit) height[c] = -20;
    height[28] = -30;
    const sea = Uint8Array.from(height, (e) => (e < 0 ? Water.ocean : Water.land));
    const flow = new Float32Array(n);
    const flowDir = new Uint8Array(n).fill(NO_DIR);
    flow[27] = 100;
    flow[29] = 50;
    extendRivers(g, height, sea, exposedShelf(height, sea), flow, flowDir);
    expect(flowDir[28]).toBe(NO_DIR);
    expect(flow[28]).toBe(150);
  });
});

describe('hielo', () => {
  const water = new Uint8Array(n).fill(Water.land);
  const dry = new Uint8Array(n);
  const cover = (summerC: number, rainMm: number) =>
    iceCover(
      g,
      new Float32Array(n).fill(summerC - 10),
      new Float32Array(n).fill(10),
      new Float32Array(n).fill(rainMm),
      water,
      dry,
    );

  it('se junta donde el verano es frío y nieva; dura más cuanto más frío', () => {
    const [cold, colder, warm, arid] = [cover(6, 800), cover(1, 800), cover(28, 800), cover(6, 50)];
    expect(cold[0]).toBeGreaterThan(0);
    expect(colder[0]).toBeGreaterThan(cold[0] ?? 0);
    expect(Math.max(...warm)).toBe(0);
    expect(Math.max(...arid)).toBe(0);
    // El mismo verano: hielo cerca del polo, nada en el ecuador.
    expect(cold[4 * g.width]).toBe(0);
  });

  it('no hay hielo sobre el mar', () => {
    const sea = new Uint8Array(n).fill(Water.ocean);
    const flat = new Float32Array(n);
    const rain = new Float32Array(n).fill(800);
    expect(Math.max(...iceCover(g, flat, flat, rain, sea, dry))).toBe(0);
  });
});
