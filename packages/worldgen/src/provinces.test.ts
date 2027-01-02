// Reparto (P3.10) y datos por provincia (P3.6–P3.8) sobre rásters dibujados a mano.
import { Biomes, Soils } from '@ws/content';
import { describe, expect, it, vi } from 'vitest';
import { PLANET } from './config';
import { Water } from './hydrology';
import { nearestShore } from './crossings';
import { assignProvinces, type ProvinceInputs, provinceStatics } from './provinces';
import { type Grid, NO_DIR } from './raster';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const g = { width: 64, height: 32 };
const n = g.width * g.height;
const cellKm = PLANET.circumferenceKm / g.width;
const WEST = 1;
const EAST = 2;
const west = (i: number) => i % g.width < g.width / 2;

/** Todo tierra llana y pareja, salvo lo que cambie `over`. */
function inputs(n: number, over: Partial<ProvinceInputs>): ProvinceInputs {
  return {
    elevation: new Float32Array(n).fill(100),
    water: new Uint8Array(n).fill(Water.land),
    biome: new Uint8Array(n).fill(Biomes.indexOf('temperateForest')),
    flow: new Float32Array(n),
    flowDir: new Uint8Array(n).fill(NO_DIR),
    shore: Int32Array.from({ length: n }, (_, i) => i),
    navigable: new Uint8Array(n),
    habitability: new Float32Array(n),
    vegetation: new Uint8Array(n).fill(255),
    soil: new Uint8Array(n).fill(Soils.indexOf('brownEarth')),
    fertility: new Uint8Array(n).fill(128),
    arable: new Float32Array(n).fill(0.5),
    temperature: new Float32Array(n),
    precipitation: new Float32Array(n),
    ...over,
  };
}

/** Sin provincias inundables. */
const dry = { exposed: new Uint8Array(n), dryAboveM: new Float32Array(3).fill(-Infinity) };

function statics(over: Partial<ProvinceInputs>) {
  const province = Uint16Array.from({ length: n }, (_, i) => (west(i) ? WEST : EAST));
  return provinceStatics(g, cellKm, province, 2, inputs(n, over), dry);
}

describe('provinceStatics', () => {
  it('el suelo es el que ocupa más celdas', () => {
    const loess = Soils.indexOf('loess');
    const soil = Uint8Array.from({ length: n }, (_, i) =>
      west(i) && i % 3 !== 0 ? loess : Soils.indexOf('podzol'),
    );
    const p = statics({ soil });
    expect(Soils.at(p.soil[WEST] ?? 0).key).toBe('loess');
    expect(Soils.at(p.soil[EAST] ?? 0).key).toBe('podzol');
  });
  it('la fertilidad es la de la tierra que se cultiva: vale el valle, no el desierto', () => {
    // Una de cada ocho celdas es valle fértil; el resto, estéril. En el este no se cultiva nada.
    const valley = (i: number) => i % 8 === 0;
    const p = statics({
      fertility: Uint8Array.from({ length: n }, (_, i) => (valley(i) ? 230 : 25)),
      arable: Float32Array.from({ length: n }, (_, i) => (west(i) && valley(i) ? 0.8 : 0)),
    });
    expect(p.fertility[WEST]).toBeGreaterThan(0.75);
    expect(p.fertility[EAST]).toBeCloseTo((230 / 8 + (25 * 7) / 8) / 255, 3);
  });
  it('en la ladera hay piedra y no arcilla', () => {
    const p = statics({
      elevation: Float32Array.from({ length: n }, (_, i) =>
        west(i) ? 100 + (i % 2) * 60 * cellKm : 100,
      ),
    });
    const flat = Soils.byKey('brownEarth');
    expect(p.stone[EAST]).toBeCloseTo(flat.stone, 1);
    expect(p.clay[EAST]).toBeCloseTo(flat.clay, 1);
    expect(p.stone[WEST]).toBeGreaterThan(0.9);
    expect(p.clay[WEST]).toBeLessThan(0.1);
  });
  it('la madera depende de cuánto crece y de qué: ni pradera ni bosque ralo', () => {
    const wood = (key: string, vegetation: number) =>
      statics({
        biome: new Uint8Array(n).fill(Biomes.indexOf(key)),
        vegetation: new Uint8Array(n).fill(vegetation),
      }).woodland[WEST] ?? 0;
    expect(wood('temperateForest', 255)).toBeCloseTo(Biomes.byKey('temperateForest').trees, 5);
    expect(wood('temperateForest', 51)).toBeCloseTo(0.2 * wood('temperateForest', 255), 5);
    expect(wood('grassland', 255)).toBeLessThan(0.2);
  });
});

describe('assignProvinces', () => {
  const plain: Grid = { width: 256, height: 128 };
  const cells = plain.width * plain.height;
  const km = 20;
  const x = (i: number) => i % plain.width;
  const floats = (f: (i: number) => number) => Float32Array.from({ length: cells }, (_, i) => f(i));
  const bytes = (f: (i: number) => number) => Uint8Array.from({ length: cells }, (_, i) => f(i));
  const assign = (over: Partial<ProvinceInputs>, target = 60) =>
    assignProvinces(7, plain, target, km, inputs(cells, over));

  /** Parte (fraction) de las filas donde cambia la provincia al pasar de la columna a a la b. */
  const split = (province: Uint16Array, a: number, b: number) => {
    let changes = 0;
    for (let row = 0; row < plain.height; row++)
      if (province[row * plain.width + a] !== province[row * plain.width + b]) changes++;
    return changes / plain.height;
  };
  const LINE = 100;

  it('un río grande hace de frontera, aun en la llanura', () => {
    const flow = floats((i) => (x(i) === LINE ? 1e5 : 0));
    const flowDir = bytes((i) => (x(i) === LINE ? 2 : NO_DIR));
    expect(split(assign({ flow, flowDir }).province, LINE - 1, LINE + 1)).toBeGreaterThan(0.6);
    expect(split(assign({}).province, LINE - 1, LINE + 1)).toBeLessThan(0.4);
  });

  it('un río en diagonal tampoco se atraviesa por las esquinas', () => {
    // Escalera de celdas que solo se tocan en diagonal: (x, y) → (x + 1, y + 1).
    const onRiver = (i: number) => x(i) === 60 + Math.floor(i / plain.width);
    const { province } = assign({
      flow: floats((i) => (onRiver(i) ? 1e5 : 0)),
      flowDir: bytes((i) => (onRiver(i) ? 1 : NO_DIR)),
    });
    let apart = 0;
    for (let row = 0; row < plain.height; row++) {
      const i = row * plain.width + 60 + row;
      if (province[i - 1] !== province[i + 1]) apart++;
    }
    expect(apart / plain.height).toBeGreaterThan(0.6);
  });

  it('una sierra angosta hace de frontera', () => {
    const ridge = (h: number) => ({
      elevation: floats((i) => Math.max(100, h - Math.abs(x(i) - LINE) * (h / 3))),
    });
    expect(split(assign(ridge(2500)).province, LINE - 3, LINE + 3)).toBeGreaterThan(0.8);
    expect(split(assign(ridge(100)).province, LINE - 3, LINE + 3)).toBeLessThan(0.6);
  });

  it('las provincias son más chicas donde vive más gente', () => {
    const { province } = assign({ habitability: floats((i) => (x(i) < 128 ? 0.7 : 0)) }, 120);
    const count = (from: number, to: number) =>
      new Set(province.filter((_, i) => x(i) >= from && x(i) < to)).size;
    expect(count(10, 118) / count(138, 246)).toBeGreaterThan(2);
  });

  it('los islotes no son provincias', () => {
    // Un continente y una fila de islas de una celda frente a la costa.
    const land = (i: number) => {
      const row = Math.floor(i / plain.width);
      return x(i) < 120 || (x(i) === 123 && row % 6 === 0);
    };
    const water = bytes((i) => (land(i) ? Water.land : Water.ocean));
    const { province, count } = assign({ water, shore: nearestShore(plain, km, water) });
    const area = new Float64Array(count + 1);
    for (const p of province) area[p] = (area[p] ?? 0) + km * km;
    expect(Math.min(...area.subarray(1))).toBeGreaterThan(10 * km * km);
    expect(province[123]).toBeGreaterThan(0);
  });
});

describe('asiento', () => {
  it('cae en tierra de la provincia, y en la buena si la hay', () => {
    const oasis = 10 * g.width + 6;
    const habitability = new Float32Array(n);
    habitability[oasis] = 1;
    const p = statics({ habitability });
    expect([p.seatX[WEST], p.seatY[WEST]]).toEqual([6, 10]);
    expect(p.seatX[EAST]).toBeCloseTo(p.centroidX[EAST] ?? 0, -0.5);
  });

  it('en una provincia de dos islas no cae en el agua', () => {
    const land = (i: number) => {
      const x = i % g.width;
      return (x >= 5 && x < 10) || (x >= 20 && x < 25);
    };
    const province = Uint16Array.from({ length: n }, (_, i) => (land(i) ? 1 : 0));
    const p = provinceStatics(g, cellKm, province, 1, inputs(n, {}), dry);
    const at = (x: number, y: number) => province[Math.round(y) * g.width + Math.round(x)];
    expect(at(p.centroidX[1] ?? 0, p.centroidY[1] ?? 0)).toBe(0);
    expect(at(p.seatX[1] ?? 0, p.seatY[1] ?? 0)).toBe(1);
  });
});
