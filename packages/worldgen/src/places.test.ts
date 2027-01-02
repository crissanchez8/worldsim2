// Lugares con nombre (P3.10, D80) sobre un mundo dibujado a mano: un continente con un mar adentro,
// una sierra y un río.
import { describe, expect, it, vi } from 'vitest';
import { PLACES } from './config';
import { Water } from './hydrology';
import { namePlaces, PLACE_KINDS, type PlaceInput, type PlaceKind } from './places';
import { type Grid, NO_DIR } from './raster';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const g: Grid = { width: 512, height: 256 };
const n = g.width * g.height;
const cellKm = 40_075 / g.width;
const X = (i: number) => i % g.width;
const Y = (i: number) => Math.floor(i / g.width);
const inside = (i: number, x: number, y: number, w: number, h: number) =>
  X(i) >= x && X(i) < x + w && Y(i) >= y && Y(i) < y + h;

/** Comunicado con el océano por un canal angosto, como el Mar Negro. */
const isSea = (i: number) => inside(i, 150, 100, 14, 14);
const isChannel = (i: number) => inside(i, 164, 106, 56, 2);
const isLand = (i: number) => inside(i, 100, 60, 120, 120) && !isSea(i) && !isChannel(i);
const isRidge = (i: number) => inside(i, 110, 65, 90, 6);
/** Meseta igual de alta que la sierra, pero sin choque de placas. */
const isPlateau = (i: number) => inside(i, 110, 160, 90, 12);
/** Baja derecho del centro a la costa sur. */
const isRiver = (i: number) => X(i) === 130 && Y(i) >= 120 && Y(i) < 180;

function input(): PlaceInput {
  const bytes = (f: (i: number) => number) => Uint8Array.from({ length: n }, (_, i) => f(i));
  const province = Uint16Array.from({ length: n }, (_, i) =>
    isLand(i) ? 1 + Math.floor((X(i) - 100) / 60) : 0,
  );
  return {
    water: bytes((i) => (isLand(i) ? Water.land : Water.ocean)),
    elevation: Float32Array.from({ length: n }, (_, i) =>
      isRidge(i) || isPlateau(i) ? 3000 : isLand(i) ? 200 : -3000,
    ),
    flow: Float32Array.from({ length: n }, (_, i) => (isRiver(i) ? 20_000 + Y(i) * 100 : 0)),
    flowDir: bytes((i) => (isRiver(i) ? 2 : NO_DIR)),
    orogen: bytes(() => 0),
    oldOrogen: bytes((i) => (isRidge(i) ? 200 : 0)),
    province,
    provinces: {
      count: 2,
      seatX: Float32Array.of(0, 130, 190),
      seatY: Float32Array.of(0, 120, 120),
    },
    seaZone: Uint16Array.from({ length: n }, (_, i) =>
      isLand(i) ? 0 : isSea(i) ? 1 : 2 + Math.floor(X(i) / 128),
    ),
    zoneCount: 5,
  };
}

describe('namePlaces', () => {
  const data = input();
  const r = namePlaces(3, g, cellKm, data);
  const of = (kind: PlaceKind) =>
    Array.from({ length: r.places.count }, (_, k) => k + 1).filter(
      (k) => PLACE_KINDS[r.places.kind[k] ?? 0] === kind,
    );
  const cell = (k: number) =>
    Math.floor(r.places.y[k] ?? 0) * g.width + Math.floor(r.places.x[k] ?? 0);

  it('el agua rodeada de tierra es un mar; la de afuera, océanos', () => {
    const [sea] = of('sea').filter((k) => isSea(cell(k)));
    expect(sea).toBeDefined();
    expect(r.sea[1]).toBe(sea);
    // El rótulo va en el medio del agua.
    expect(Math.abs(X(cell(sea ?? 0)) - 157)).toBeLessThanOrEqual(3);
    expect(Math.abs(Y(cell(sea ?? 0)) - 107)).toBeLessThanOrEqual(3);
    expect(of('ocean').length).toBeGreaterThan(1);
    for (let z = 2; z <= data.zoneCount; z++) expect(of('ocean')).toContain(r.sea[z]);
  });

  it('la sierra lleva nombre; la meseta sin choque de placas, no', () => {
    expect(of('range').length).toBeGreaterThan(0);
    for (const k of of('range')) expect(isRidge(cell(k)), `lugar ${k}`).toBe(true);
  });

  it('el río lleva nombre, mide su curso y es el de la provincia que cruza', () => {
    const [river, ...others] = of('river');
    expect(others).toHaveLength(0);
    expect(isRiver(cell(river ?? 0))).toBe(true);
    expect(r.places.size[river ?? 0]).toBeCloseTo(59 * cellKm, -1);
    expect([...r.river]).toEqual([0, river, 0]);
  });

  it('un arroyo corto no lleva nombre', () => {
    const short = (i: number) => isRiver(i) && Y(i) >= 180 - PLACES.minRiverKm / cellKm + 1;
    const brook = namePlaces(3, g, cellKm, {
      ...data,
      flow: data.flow.map((f, i) => (short(i) ? f : 0)),
    });
    expect([...brook.river]).toEqual([0, 0, 0]);
  });

  it('los nombres no se repiten, son cortos y dependen de la seed', () => {
    const names = [...r.provinceNames.slice(1), ...r.places.name.slice(1)];
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name.length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(PLACES.maxNameLetters);
    }
    expect(namePlaces(3, g, cellKm, data).places.name).toEqual(r.places.name);
    expect(namePlaces(4, g, cellKm, data).provinceNames).not.toEqual(r.provinceNames);
  });
});
