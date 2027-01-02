// Cruces de agua, islas agrupadas y comunicaciones (P3.10) sobre islas dibujadas a mano.
import { describe, expect, it, vi } from 'vitest';
import { PROVINCES, SEAS } from './config';
import { findCrossings, nearestShore } from './crossings';
import { provinceLinks } from './graph';
import { Water } from './hydrology';
import { groupIslands } from './islands';
import type { Grid } from './raster';
import { assignSeaZones, seaZoneStatics } from './seas';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const g: Grid = { width: 256, height: 128 };
const cellKm = 20;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Islas rectangulares: la k-ésima es la provincia k + 1. */
function islands(...boxes: readonly Box[]) {
  const province = new Uint16Array(g.width * g.height);
  boxes.forEach((b, k) => {
    for (let y = b.y; y < b.y + b.h; y++)
      for (let x = b.x; x < b.x + b.w; x++)
        province[y * g.width + ((x + g.width) % g.width)] = k + 1;
  });
  const water = Uint8Array.from(province, (p) => (p === 0 ? Water.ocean : Water.land));
  return { province, water, shore: nearestShore(g, cellKm, water), count: boxes.length };
}

const crossings = (m: ReturnType<typeof islands>, maxKm: number) =>
  findCrossings(g, cellKm, m.province, m.shore, maxKm);
const pairs = (list: readonly { readonly a: number; readonly b: number }[]) =>
  list.map(({ a, b }) => [a, b]);

describe('findCrossings', () => {
  it('mide el agua entre costas, en recto y en diagonal', () => {
    const [straight] = crossings(
      islands({ x: 10, y: 10, w: 20, h: 20 }, { x: 34, y: 10, w: 20, h: 20 }),
      400,
    );
    expect(straight).toMatchObject({ a: 1, b: 2, km: 4 * cellKm });
    const [diagonal] = crossings(
      islands({ x: 10, y: 10, w: 20, h: 20 }, { x: 34, y: 34, w: 20, h: 20 }),
      400,
    );
    expect(diagonal?.km).toBeCloseTo((5 * Math.SQRT2 - 1) * cellKm, 5);
  });

  it('cruza la costura E-O y el punto medio está en el agua', () => {
    const m = islands({ x: 240, y: 10, w: 14, h: 20 }, { x: 2, y: 10, w: 20, h: 20 });
    const [c] = crossings(m, 400);
    expect(c?.km).toBe(4 * cellKm);
    expect(m.water[c?.cell ?? 0]).toBe(Water.ocean);
  });

  it('respeta el máximo y no pasa por encima de una tercera isla', () => {
    const far = islands({ x: 10, y: 10, w: 20, h: 20 }, { x: 40, y: 10, w: 20, h: 20 });
    expect(crossings(far, 200)).toHaveLength(1);
    expect(crossings(far, 199)).toHaveLength(0);
    const row = islands(
      { x: 10, y: 10, w: 10, h: 60 },
      { x: 30, y: 10, w: 10, h: 60 },
      { x: 23, y: 0, w: 4, h: 128 },
    );
    expect(pairs(crossings(row, 400))).toEqual([
      [1, 3],
      [2, 3],
    ]);
  });
});

describe('groupIslands', () => {
  const minKm2 = 15_000;
  const group = (m: ReturnType<typeof islands>) => {
    const count = groupIslands(g, cellKm, m.province, m.shore, m.count, minKm2);
    const at = (b: Box) => m.province[b.y * g.width + b.x] ?? 0;
    return { count, at };
  };
  const big = { x: 10, y: 10, w: 30, h: 30 };

  it('un islote cerca de la costa se suma a ella; lejos, queda solo', () => {
    const near = { x: 43, y: 20, w: 3, h: 3 };
    const close = group(islands(big, near));
    expect(close.count).toBe(1);
    expect(close.at(near)).toBe(close.at(big));
    // A 200 km: más que un estrecho, menos que un archipiélago.
    const away = { x: 50, y: 20, w: 3, h: 3 };
    const apart = group(islands(big, away));
    expect(apart.count).toBe(2);
    expect(apart.at(away)).not.toBe(apart.at(big));
  });

  it('los islotes a media distancia forman un archipiélago, sin sumarse a la costa', () => {
    const one = { x: 90, y: 20, w: 3, h: 3 };
    const two = { x: 100, y: 20, w: 3, h: 3 };
    const { count, at } = group(islands(big, one, two));
    expect(count).toBe(2);
    expect(at(one)).toBe(at(two));
    expect(at(one)).not.toBe(at(big));
  });

  it('una provincia chica de tierra firme no se une a la isla de enfrente', () => {
    const corner = { x: 40, y: 20, w: 3, h: 3 };
    const isle = { x: 46, y: 10, w: 20, h: 20 };
    const { count, at } = group(islands(big, corner, isle));
    expect(count).toBe(3);
    expect(at(corner)).not.toBe(at(isle));
  });

  it('una isla grande no se toca aunque esté cerca', () => {
    const side = Math.ceil(Math.sqrt(minKm2) / cellKm);
    expect(group(islands(big, { x: 43, y: 20, w: side, h: side })).count).toBe(2);
  });
});

describe('provinceLinks', () => {
  const straits = (m: ReturnType<typeof islands>) =>
    pairs(provinceLinks(g, cellKm, m.province, m.shore).straits);

  it('un brazo de mar angosto es un estrecho; uno ancho, no', () => {
    const cells = PROVINCES.straitMaxKm / cellKm;
    const at = (gap: number) =>
      straits(islands({ x: 10, y: 10, w: 20, h: 20 }, { x: 30 + gap, y: 10, w: 20, h: 20 }));
    expect(at(cells)).toEqual([[1, 2]]);
    expect(at(cells + 1)).toEqual([]);
  });

  it('las dos orillas de una bahía no son un estrecho: el fondo las une por tierra', () => {
    const bay = islands(
      { x: 10, y: 10, w: 20, h: 30 },
      { x: 33, y: 10, w: 20, h: 30 },
      { x: 10, y: 40, w: 43, h: 10 },
    );
    const links = provinceLinks(g, cellKm, bay.province, bay.shore);
    expect(links.straits).toHaveLength(0);
    expect(links.land.size).toBe(2);
  });
});

describe('zonas marítimas', () => {
  it('la costa y el mar abierto son zonas distintas, y el estrecho queda marcado', () => {
    const m = islands({ x: 60, y: 40, w: 20, h: 20 }, { x: 83, y: 40, w: 20, h: 20 });
    const { straits } = provinceLinks(g, cellKm, m.province, m.shore);
    const z = assignSeaZones(5, g, 40, cellKm, m.water, m.shore);
    const s = seaZoneStatics(cellKm, z.seaZone, z.count, z.coastal, straits);
    const at = (x: number, y: number) => z.seaZone[y * g.width + x] ?? 0;
    expect(at(70, 50)).toBe(0); // tierra
    expect(s.coastal[at(81, 50)]).toBe(1);
    expect(s.strait[z.seaZone[straits[0]?.cell ?? 0] ?? 0]).toBe(1);
    expect(s.coastal[at(200, 100)]).toBe(0);
    expect(s.strait[at(200, 100)]).toBe(0);
    expect(s.area.reduce((a, b) => a + b, 0)).toBeCloseTo(
      m.water.filter((w) => w === Water.ocean).length * cellKm * cellKm,
      0,
    );
  });

  it('frente a una costa larga: franja de 200 km en zonas chicas y mar abierto en zonas grandes', () => {
    const m = islands({ x: 0, y: 90, w: g.width, h: 38 });
    const z = assignSeaZones(5, g, 12, cellKm, m.water, m.shore);
    const s = seaZoneStatics(cellKm, z.seaZone, z.count, z.coastal, []);
    const strip = z.coastal.reduce((a, b) => a + b, 0) / g.width;
    expect(strip * cellKm).toBe(SEAS.coastalKm);
    const mean = (kind: number) => {
      const areas = [...s.area].filter((_, k) => k > 0 && s.coastal[k] === kind);
      return areas.reduce((a, b) => a + b, 0) / areas.length;
    };
    expect(mean(0) / mean(1)).toBeGreaterThan(SEAS.openSize / 2);
    expect(Math.abs(z.count - 12)).toBeLessThanOrEqual(3);
  });
});
