// Colores por provincia (RGBA8 por id) y paleta de biomas. La API del mapa recibe un array de
// colores por provincia: el relleno político (P2.4, D63: el slot de la polity dueña, que sale del
// coloreo de grafo de `map/political.ts`, pintado con la paleta política) y modos de prueba
// (bioma dominante, id).
import { Biomes } from '@ws/content';
import { NO_SLOT, POLITICAL_PALETTE } from '@ws/ui/political';
import { BIOME_COLOR } from '@ws/ui/tokens';
import type { ProvinceStatic } from '@ws/worldgen';

export type Rgb = readonly [number, number, number];

export const COLOR_MODES = ['political', 'biome', 'id', 'none'] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

export function isColorMode(value: string): value is ColorMode {
  return (COLOR_MODES as readonly string[]).includes(value);
}

/** Color de cada bioma (token), en el orden de `Biomes` (índice = valor del ráster). */
export function biomeColors(): Rgb[] {
  const palette: Readonly<Record<string, string>> = BIOME_COLOR;
  return Biomes.rows.map((row) => {
    const color = palette[row.key];
    if (!color) throw new Error(`mapa: el bioma "${row.key}" no tiene color`);
    return hexToRgb(color);
  });
}

/** Bytes por provincia en el array de colores (RGBA8). */
export const COLOR_STRIDE = 4;

function channel(v: number): number {
  return Math.min(255, Math.max(0, Math.round(v * 255)));
}

/** HSL (h, s, l ∈ [0, 1]) → sRGB 0–255. */
export function hslToRgb(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h * 12) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [channel(f(0)), channel(f(8)), channel(f(4))];
}

/** Mezcla de enteros de 32 bits (avalancha): semillas cercanas dan colores lejanos. */
function mix32(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Saturación y luminosidad de los colores por semilla (fraction): pastel legible sobre el relieve. */
const SEED_SATURATION = [0.45, 0.7] as const;
const SEED_LIGHTNESS = [0.48, 0.66] as const;

/** Color estable para una semilla entera (p. ej. `colorSeed` de una polity o el id de prueba). */
export function colorFromSeed(seed: number): Rgb {
  const h = mix32(seed);
  const hue = (h & 0xffff) / 0x10000;
  const s =
    SEED_SATURATION[0] + (((h >>> 16) & 0xff) / 255) * (SEED_SATURATION[1] - SEED_SATURATION[0]);
  const l = SEED_LIGHTNESS[0] + ((h >>> 24) / 255) * (SEED_LIGHTNESS[1] - SEED_LIGHTNESS[0]);
  return hslToRgb(hue, s, l);
}

function fill(count: number, colorOf: (id: number) => Rgb | null): Uint8Array {
  const out = new Uint8Array((count + 1) * COLOR_STRIDE);
  for (let id = 1; id <= count; id++) {
    const c = colorOf(id);
    if (!c) continue;
    out.set([c[0], c[1], c[2], 255], id * COLOR_STRIDE);
  }
  return out;
}

/** `#rrggbb` → sRGB 0–255. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`mapa: color inválido ${hex}`);
  return [parseInt(m[1] ?? '', 16), parseInt(m[2] ?? '', 16), parseInt(m[3] ?? '', 16)];
}

/** Color de cada slot de la paleta política (token del Design System). */
export const POLITICAL_RGB: readonly Rgb[] = POLITICAL_PALETTE.colors.map(hexToRgb);

/** Relleno político: el color del slot de la polity dueña de cada provincia; sin dueño, sin relleno. */
export function politicalColors(
  slots: ArrayLike<number>,
  count: number,
  palette: readonly Rgb[] = POLITICAL_RGB,
): Uint8Array {
  return fill(count, (id) => {
    const slot = slots[id] ?? NO_SLOT;
    if (slot === NO_SLOT) return null;
    const color = palette[slot];
    if (!color)
      throw new Error(`mapa: slot ${slot} fuera de la paleta política (K = ${palette.length})`);
    return color;
  });
}

/** Marca de una provincia bajo el mar en la tabla de colores: sin relleno y sin frontera. */
export const SUBMERGED_RGBA = [255, 0, 0, 0] as const;

/** Marca en `rgba` las provincias que el mar ya cubrió en `year`. */
export function markSubmerged(
  rgba: Uint8Array,
  floodYear: ArrayLike<number>,
  year: number,
): Uint8Array {
  for (let id = 1; id < floodYear.length; id++) {
    if (isSubmerged(floodYear, id, year)) rgba.set(SUBMERGED_RGBA, id * COLOR_STRIDE);
  }
  return rgba;
}

/** El mar ya cubrió la provincia en ese año. */
export function isSubmerged(floodYear: ArrayLike<number>, id: number, year: number): boolean {
  const flooded = floodYear[id] ?? 0;
  return flooded !== 0 && flooded <= year;
}

/**
 * Colores por modo. `political` recibe el slot de cada provincia (`PoliticalTrack.slotsAt`); sin
 * slots todavía (antes del primer año) = sin relleno. `none` = sin relleno (alfa 0: tampoco hay
 * fronteras políticas).
 */
export function provinceColors(
  mode: ColorMode,
  provinces: Pick<ProvinceStatic, 'count' | 'dominantBiome'>,
  political?: ArrayLike<number>,
): Uint8Array {
  switch (mode) {
    case 'political':
      return political
        ? politicalColors(political, provinces.count)
        : fill(provinces.count, () => null);
    case 'biome': {
      const colors = biomeColors();
      return fill(provinces.count, (id) => colors[provinces.dominantBiome[id] ?? 0] ?? null);
    }
    case 'id':
      return fill(provinces.count, colorFromSeed);
    case 'none':
      return fill(provinces.count, () => null);
  }
}
