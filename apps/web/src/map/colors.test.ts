import { Biomes } from '@ws/content';
import { describe, expect, it } from 'vitest';
import { NO_SLOT, POLITICAL_PALETTE } from '@ws/ui/political';
import {
  biomeColors,
  COLOR_MODES,
  COLOR_STRIDE,
  hexToRgb,
  POLITICAL_RGB,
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
  const COUNT = 4;

  it('modo político: el color del slot de cada provincia; sin dueño, sin relleno', () => {
    expect(POLITICAL_RGB).toHaveLength(POLITICAL_PALETTE.colors.length);
    expect(hexToRgb('#d1ac01')).toEqual([0xd1, 0xac, 0x01]);
    const last = POLITICAL_RGB.length - 1;
    expect(() => hexToRgb('rojo')).toThrow(/inválido/);
    const slots = Uint8Array.from([NO_SLOT, 0, NO_SLOT, last, 0]);
    const rgba = provinceColors('political', COUNT, slots);
    expect(rgba.length).toBe((COUNT + 1) * COLOR_STRIDE);
    expect([...rgba.subarray(4, 8)]).toEqual([...(POLITICAL_RGB[0] ?? []), 255]);
    expect([...rgba.subarray(8, 12)]).toEqual([0, 0, 0, 0]);
    expect([...rgba.subarray(12, 16)]).toEqual([...(POLITICAL_RGB[last] ?? []), 255]);
    // Antes del primer año (sin slots) no hay relleno.
    expect([...provinceColors('political', COUNT)].every((v) => v === 0)).toBe(true);
    // Un slot fuera de la paleta es un error de K, no un hueco silencioso.
    expect(() =>
      provinceColors('political', COUNT, Uint8Array.from([0, last + 1, 0, 0, 0])),
    ).toThrow(/fuera de la paleta/);
  });

  it('los modos físicos no llevan relleno por provincia ni fronteras políticas', () => {
    const slots = Uint8Array.from([0, 1, 2, 3, 4]);
    for (const mode of COLOR_MODES.filter((m) => m !== 'political')) {
      expect([...provinceColors(mode, COUNT, slots)].every((v) => v === 0)).toBe(true);
    }
  });

  it('dos colores vecinos de la paleta se distinguen en el número que compara el shader', () => {
    const keys = POLITICAL_RGB.map(([r, g, b]) => r + g * 256 + b * 65536);
    expect(new Set(keys).size).toBe(keys.length);
    expect(Math.min(...keys)).toBeGreaterThan(0);
  });

  it('todos los biomas del contenido tienen color', () => {
    expect(biomeColors()).toHaveLength(Biomes.rows.length);
  });
});
