// Datos por provincia (P3.6–P3.8) sobre un ráster dibujado a mano: dos provincias, oeste y este.
import { Biomes, Soils } from '@ws/content';
import { describe, expect, it } from 'vitest';
import { PLANET } from './config';
import { Water } from './hydrology';
import { type ProvinceInputs, provinceStatics } from './provinces';

const g = { width: 64, height: 32 };
const n = g.width * g.height;
const cellKm = PLANET.circumferenceKm / g.width;
const WEST = 1;
const EAST = 2;
const west = (i: number) => i % g.width < g.width / 2;

function statics(over: Partial<ProvinceInputs>) {
  const input: ProvinceInputs = {
    elevation: new Float32Array(n).fill(100),
    water: new Uint8Array(n).fill(Water.land),
    biome: new Uint8Array(n).fill(Biomes.indexOf('temperateForest')),
    flow: new Float32Array(n),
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
  const province = Uint16Array.from({ length: n }, (_, i) => (west(i) ? WEST : EAST));
  return provinceStatics(g, cellKm, province, 2, input);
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
