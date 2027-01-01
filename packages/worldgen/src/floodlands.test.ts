// Reparto de la plataforma en provincias (P3.9), sobre mapas dibujados a mano.
import { describe, expect, it } from 'vitest';
import { nearestShore } from './crossings';
import { exposedShelf, floodYearOf } from './deglaciation';
import { assignFloodlands } from './floodlands';
import { Water } from './hydrology';

const g = { width: 48, height: 24 };
const n = g.width * g.height;
const cellKm = 40;
const DEEP = -500;

/** Mapa por celda: altura (m). Cada masa de tierra es una provincia, numeradas por `owner`. */
function split(height: (x: number, y: number) => number, owner: (x: number) => number, count = 2) {
  const elevation = Float32Array.from({ length: n }, (_, i) =>
    height(i % g.width, Math.floor(i / g.width)),
  );
  const water = Uint8Array.from(elevation, (e) => (e < 0 ? Water.ocean : Water.land));
  const province = Uint16Array.from({ length: n }, (_, i) =>
    water[i] === Water.land ? owner(i % g.width) : 0,
  );
  const out = assignFloodlands(1, g, cellKm, {
    elevation,
    water,
    exposed: exposedShelf(elevation, water),
    shore: nearestShore(g, cellKm, water),
    province,
    count,
    links: { near: () => false, land: new Map(), straits: [] },
  });
  return { ...out, elevation, at: (x: number, y: number) => out.painted[y * g.width + x] ?? 0 };
}

const inRows = (y: number) => y >= 6 && y < 18;

describe('assignFloodlands', () => {
  it('una plataforma angosta es de la provincia de la costa y no suma en sus datos', () => {
    // Continente en x < 20 y una franja de una celda; después, mar hondo.
    const w = split(
      (x, y) => (!inRows(y) ? DEEP : x < 20 ? 100 : x === 20 ? -30 : DEEP),
      () => 1,
      1,
    );
    expect(w.count).toBe(1);
    expect(w.at(20, 10)).toBe(1);
    expect(w.region[10 * g.width + 20]).toBe(0);
    expect([...w.floodYear]).toEqual([0, 0]);
  });

  it('una franja larga que no llega lejos de la costa tampoco es provincia', () => {
    // Tres celdas (120 km) de plataforma, con área de sobra para una provincia.
    const w = split(
      (x, y) => (!inRows(y) ? DEEP : x < 20 ? 100 : x < 23 ? -30 : DEEP),
      (x) => 1 + Math.floor(x / 5),
      4,
    );
    expect(w.count).toBe(4);
    expect(w.at(22, 10)).toBe(4);
  });

  it('una plataforma ancha tiene provincias propias, con ids después de las permanentes', () => {
    const w = split(
      (x, y) => (!inRows(y) ? DEEP : x < 20 ? 100 : x < 32 ? -30 : DEEP),
      () => 1,
      1,
    );
    expect(w.count).toBeGreaterThan(1);
    expect(w.at(20, 10)).toBe(1); // la franja
    expect(w.at(28, 10)).toBeGreaterThan(1);
    for (let p = 2; p <= w.count; p++) expect(w.floodYear[p]).toBe(floodYearOf(-30));
    expect(w.borders.size).toBeGreaterThan(0);
  });

  it('un paso angosto entre dos tierras es provincia: al inundarse las separa', () => {
    // Dos continentes a 5 celdas; entre ellos, un istmo de dos filas a −25 m.
    const height = (x: number, y: number) => {
      if (!inRows(y)) return DEEP;
      if (x < 15 || (x >= 20 && x < 35)) return 100;
      return x < 20 && (y === 11 || y === 12) ? -25 : DEEP;
    };
    const w = split(height, (x) => (x < 15 ? 1 : 2));
    const bridge = w.at(17, 11);
    expect(bridge).toBeGreaterThan(2);
    expect(w.floodYear[bridge]).toBe(floodYearOf(-25));
    const touched = [...w.borders.keys()].filter((key) => key % 65536 === bridge);
    expect(touched.map((key) => Math.floor(key / 65536)).sort((a, b) => a - b)).toEqual([1, 2]);
  });

  it('se inunda cuando el mar pasa la altura del medio; lo de arriba queda en seco hasta entonces', () => {
    const w = split(
      (x, y) => (!inRows(y) ? DEEP : x < 20 ? 100 : x < 32 ? (y < 12 ? -20 : -60) : DEEP),
      () => 1,
      1,
    );
    for (let p = 2; p <= w.count; p++) {
      const own = [...w.elevation].filter((_, i) => w.region[i] === p).sort((a, b) => a - b);
      const middle = own[Math.floor(own.length / 2)] ?? 0;
      expect(w.dryAboveM[p]).toBe(middle);
      expect(w.floodYear[p]).toBe(floodYearOf(middle));
    }
  });

  it.each([
    ['perdida en alta mar', 30],
    ['a la vista de la costa, pero más lejos que un estrecho', 15],
  ])('una meseta %s no es provincia', (_, from) => {
    const w = split(
      (x, y) => (!inRows(y) ? DEEP : x < 10 ? 100 : x >= from && x < from + 6 ? -30 : DEEP),
      () => 1,
      1,
    );
    expect(w.count).toBe(1);
    expect(w.at(from + 3, 10)).toBe(0);
  });
});
