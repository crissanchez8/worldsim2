// Datos de las texturas del mapa (funciones puras: arrays tipados, sin GPU).
//
// - Relieve: RGBA16F (R32F no es filtrable sin features opcionales; ≈ 4 m de precisión a 6.000 m).
//   R = elevación (m; los lagos a su nivel de desborde), G = máscara de lago (0/1), B = orilla
//   (`shoreValue`), A = hielo (0–1). Lago y orilla van aparte porque la elevación filtrada no los
//   ubica bien: a media celda de la costa, tierra (+500 m) y mar (−10 m) promedian positivo.
// - Suelo: RGBA8, color del bioma y fertilidad por celda. Lo usan los modos físicos.
// - Ids de provincia: RG8 (16 bits) con filtro NEAREST; el shader lo decodifica igual que
//   `decodeProvinceId`.
// - Tabla de colores por provincia: RGBA8 de `COLOR_TABLE_WIDTH` de ancho (≈1.500 colores en 6
//   filas); cambiar de año = reescribir esta tabla (≈ 6 KB).
import { isLake, NO_BIOME, Water } from '@ws/worldgen';
import { DataUtils } from 'three';
import { COLOR_STRIDE, type Rgb } from './colors';

/** Medio flotante de 1 (la máscara de lago). */
const HALF_ONE = DataUtils.toHalfFloat(1);

/** Altura (m) a la que la orilla llega a su valor máximo, y valor del lado más bajo. */
const SHORE = { fullM: 200, least: 0.35, shelfM: 60 } as const;
/** Últimos metros de la subida del mar (m): la costa pasa de la de entonces a la de hoy de a poco. */
const LAST_RISE_M = 10;

/**
 * Campo de orilla de una celda (−1 a 1): salta al cruzar la costa de hoy y del lado del mar sigue
 * creciendo con la altura, así que sirve para cualquier nivel del mar. Con valores parejos de los dos
 * lados, su cruce filtrado pasa por el borde entre celdas y no abraza a la tierra: por eso sale suave.
 */
export function shoreValue(elevation: number, ocean: boolean): number {
  const rest = 1 - SHORE.least;
  if (!ocean) return SHORE.least + rest * Math.min(1, Math.max(0, elevation) / SHORE.fullM);
  const depth = Math.max(0, -elevation);
  return -SHORE.least - (rest * depth) / (depth + SHORE.shelfM);
}

/** Valor de `shoreValue` donde está la costa cuando el mar está a `seaLevel` metros (≤ 0). */
export function shoreLevel(seaLevel: number): number {
  const risen = Math.min(1, Math.max(0, -seaLevel) / LAST_RISE_M);
  return shoreValue(seaLevel, true) * risen;
}

/** Medio flotante de cada valor de 8 bits (0–1). */
const HALF_BYTE = Uint16Array.from({ length: 256 }, (_, v) => DataUtils.toHalfFloat(v / 255));

export function reliefTexels(
  elevation: Float32Array,
  water: Uint8Array,
  ice: Uint8Array,
): Uint16Array {
  const out = new Uint16Array(elevation.length * 4);
  for (let i = 0, o = 0; i < elevation.length; i++, o += 4) {
    const e = elevation[i] ?? 0;
    out[o] = DataUtils.toHalfFloat(e);
    out[o + 1] = isLake(water[i]) ? HALF_ONE : 0;
    out[o + 2] = DataUtils.toHalfFloat(shoreValue(e, water[i] === Water.ocean));
    out[o + 3] = HALF_BYTE[ice[i] ?? 0] ?? 0;
  }
  return out;
}

/**
 * Celdas de agua que reciben lo de la tierra vecina (count). La costa se dibuja suave y pasa por
 * celdas de agua; sin esto, ahí faltaría el color. Solo afecta la textura: el picking usa el ráster.
 */
export const DILATE_CELLS = 2;

/** Extiende `steps` celdas los valores distintos de `empty` (vecinos E, O, S, N; wrap E-O). */
export function dilate<T extends Uint8Array | Uint16Array>(
  source: T,
  width: number,
  height: number,
  steps: number,
  empty = 0,
): T {
  const out = source.slice() as T;
  /** Vecinos en orden fijo: E, O (con wrap), S, N; −1 = fuera de los polos. */
  const neighbor = (i: number, k: number): number => {
    if (k === 0) return (i + 1) % width === 0 ? i + 1 - width : i + 1;
    if (k === 1) return i % width === 0 ? i - 1 + width : i - 1;
    if (k === 2) return i + width < width * height ? i + width : -1;
    return i - width;
  };
  /** Las celdas vacías que tocan algo, con lo que tocan. */
  let found: [cell: number, value: number][] = [];
  const look = (i: number) => {
    if (out[i] !== empty) return;
    for (let k = 0; k < 4; k++) {
      const j = neighbor(i, k);
      const value = j < 0 ? empty : (out[j] ?? empty);
      if (value !== empty) {
        found.push([i, value]);
        return;
      }
    }
  };
  for (let s = 0; s < steps; s++) {
    const previous = found;
    found = [];
    if (s === 0) for (let i = 0; i < out.length; i++) look(i);
    else for (const [i] of previous) for (let k = 0; k < 4; k++) look(Math.max(0, neighbor(i, k)));
    for (const [i, value] of found) out[i] = value;
  }
  return out;
}

/** Color del bioma (RGB) y fertilidad (A) de cada celda; cerca de la costa, también en el agua. */
export function groundTexels(
  biome: Uint8Array,
  fertility: Uint8Array,
  width: number,
  height: number,
  colors: readonly Rgb[],
): Uint8Array {
  const near = dilate(biome, width, height, DILATE_CELLS, NO_BIOME);
  const out = new Uint8Array(biome.length * 4);
  for (let i = 0, o = 0; i < near.length; i++, o += 4) {
    const color = colors[near[i] ?? NO_BIOME];
    if (!color) continue;
    out[o] = color[0];
    out[o + 1] = color[1];
    out[o + 2] = color[2];
    out[o + 3] = fertility[i] ?? 0;
  }
  return out;
}

export function provinceIdTexels(
  province: Uint16Array,
  width: number,
  height: number,
  steps = DILATE_CELLS,
): Uint8Array {
  const ids = dilate(province, width, height, steps);
  const out = new Uint8Array(ids.length * 2);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i] ?? 0;
    out[i * 2] = id & 0xff;
    out[i * 2 + 1] = id >>> 8;
  }
  return out;
}

/** Lo que hace el shader con un texel RG8 (canales normalizados a [0, 1]). */
export function decodeProvinceId(r01: number, g01: number): number {
  return Math.round(r01 * 255) + Math.round(g01 * 255) * 256;
}

/** Ancho de la tabla de colores (texels): potencia de 2, < 4096 en cualquier GPU. */
export const COLOR_TABLE_WIDTH = 256;

export function colorTableSize(count: number): { readonly width: number; readonly height: number } {
  return {
    width: COLOR_TABLE_WIDTH,
    height: Math.max(1, Math.ceil((count + 1) / COLOR_TABLE_WIDTH)),
  };
}

/** Texel de la tabla que guarda el color de la provincia `id` (el shader usa la misma cuenta). */
export function colorTableTexel(id: number): { readonly x: number; readonly y: number } {
  return { x: id % COLOR_TABLE_WIDTH, y: Math.floor(id / COLOR_TABLE_WIDTH) };
}

/**
 * Copia los colores por provincia (RGBA8 por id, `(count + 1) · 4` bytes) a la tabla. `target`
 * permite reescribir la tabla existente (cambio de año) sin reasignar.
 */
export function colorTableTexels(rgba: Uint8Array, count: number, target?: Uint8Array): Uint8Array {
  if (rgba.length !== (count + 1) * COLOR_STRIDE) {
    throw new Error(
      `mapa: colores de largo ${rgba.length}, se esperaban ${(count + 1) * COLOR_STRIDE} (count + 1 provincias × RGBA)`,
    );
  }
  const { width, height } = colorTableSize(count);
  const out = target ?? new Uint8Array(width * height * 4);
  if (out.length !== width * height * 4) throw new Error('mapa: tabla de colores de otro tamaño');
  // La tabla es fila por fila con el mismo orden que los ids: es una copia directa.
  out.set(rgba);
  out.fill(0, rgba.length);
  return out;
}
