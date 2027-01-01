import { Biomes } from '@ws/content';
import { describe, expect, it } from 'vitest';
import { NO_SLOT, POLITICAL_PALETTE } from '@ws/ui/political';
import { BIOME_COLOR } from '@ws/ui/tokens';
import {
  biomeColors,
  COLOR_STRIDE,
  colorFromSeed,
  hexToRgb,
  POLITICAL_RGB,
  hslToRgb,
  isSubmerged,
  markSubmerged,
  provinceColors,
  SUBMERGED_RGBA,
} from './colors';

describe('provincias bajo el mar', () => {
  it('se marcan desde el año en que se inundan; las demás conservan su color', () => {
    const floodYear = Int32Array.from([0, 0, -9000, -5000]);
    const paint = (year: number) =>
      markSubmerged(new Uint8Array(4 * COLOR_STRIDE).fill(200), floodYear, year);
    const at = (rgba: Uint8Array, id: number) => [...rgba.subarray(id * 4, id * 4 + 4)];
    expect(at(paint(-9001), 2)).toEqual([200, 200, 200, 200]);
    expect(at(paint(-9000), 2)).toEqual([...SUBMERGED_RGBA]);
    expect(at(paint(-9000), 3)).toEqual([200, 200, 200, 200]);
    expect(at(paint(1900), 1)).toEqual([200, 200, 200, 200]);
    expect([1, 2, 3].map((id) => isSubmerged(floodYear, id, -5000))).toEqual([false, true, true]);
  });
});

describe('colores por provincia', () => {
  const provinces = { count: 4, dominantBiome: Uint8Array.from([255, 0, 3, 3, 8]) };

  it('modo bioma: cada provincia toma el color de su bioma dominante, opaco', () => {
    const rgba = provinceColors('biome', provinces);
    expect(rgba.length).toBe((provinces.count + 1) * COLOR_STRIDE);
    const biome = (i: number) =>
      hexToRgb(BIOME_COLOR[Biomes.at(i).key as keyof typeof BIOME_COLOR]);
    expect([...rgba.subarray(4, 8)]).toEqual([...biome(0), 255]);
    expect([...rgba.subarray(8, 12)]).toEqual([...biome(3), 255]);
    expect([...rgba.subarray(16, 20)]).toEqual([...biome(8), 255]);
    // El id 0 (agua) no tiene color.
    expect([...rgba.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
  });

  it('modo id: un color estable por provincia, distinto entre vecinas', () => {
    const a = provinceColors('id', provinces);
    expect(provinceColors('id', provinces)).toEqual(a);
    const colors = [1, 2, 3, 4].map((id) => [...a.subarray(id * 4, id * 4 + 3)].join(','));
    expect(new Set(colors).size).toBe(4);
    expect([...a.subarray(4, 8)]).toEqual([...colorFromSeed(1), 255]);
  });

  it('modo político: el color del slot de cada provincia; sin dueño, sin relleno', () => {
    expect(POLITICAL_RGB).toHaveLength(POLITICAL_PALETTE.colors.length);
    expect(hexToRgb('#d1ac01')).toEqual([0xd1, 0xac, 0x01]);
    const last = POLITICAL_RGB.length - 1;
    expect(() => hexToRgb('rojo')).toThrow(/inválido/);
    const slots = Uint8Array.from([NO_SLOT, 0, NO_SLOT, last, 0]);
    const rgba = provinceColors('political', provinces, slots);
    expect([...rgba.subarray(4, 8)]).toEqual([...(POLITICAL_RGB[0] ?? []), 255]);
    expect([...rgba.subarray(8, 12)]).toEqual([0, 0, 0, 0]);
    expect([...rgba.subarray(12, 16)]).toEqual([...(POLITICAL_RGB[last] ?? []), 255]);
    // Antes del primer año (sin slots) no hay relleno.
    expect([...provinceColors('political', provinces)].every((v) => v === 0)).toBe(true);
    // Un slot fuera de la paleta es un error de K, no un hueco silencioso.
    expect(() =>
      provinceColors('political', provinces, Uint8Array.from([0, last + 1, 0, 0, 0])),
    ).toThrow(/fuera de la paleta/);
  });

  it('modo sin relleno: alfa 0 en todas (no hay relleno ni fronteras políticas)', () => {
    const rgba = provinceColors('none', provinces);
    for (let id = 0; id <= provinces.count; id++) expect(rgba[id * 4 + 3]).toBe(0);
  });

  it('todos los biomas del contenido tienen color', () => {
    expect(biomeColors()).toHaveLength(Biomes.rows.length);
  });

  it('colorFromSeed: semillas cercanas dan tonos lejanos; HSL correcto en los primarios', () => {
    expect(hslToRgb(0, 1, 0.5)).toEqual([255, 0, 0]);
    expect(hslToRgb(1 / 3, 1, 0.5)).toEqual([0, 255, 0]);
    expect(hslToRgb(2 / 3, 1, 0.5)).toEqual([0, 0, 255]);
    const distinct = new Set(Array.from({ length: 200 }, (_, i) => colorFromSeed(i).join(',')));
    expect(distinct.size).toBeGreaterThan(190);
  });
});
