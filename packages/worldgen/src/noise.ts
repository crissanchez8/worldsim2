// Ruido de gradiente 3D ("improved noise" de Perlin, 2002), reescrito del spike A (D47) bajo el
// lint del motor. La permutación sale del RNG por contador; solo usa + − × ÷ y Math.floor, así
// que da los mismos bits en todo motor JS. Muestreado sobre un cilindro, no tiene costura E-O.
import type { rng } from '@ws/core';
import { math } from '@ws/core';
import { resample } from './field';
import type { Grid } from './raster';

/** Tabla de permutación duplicada (512 entradas) para evitar el módulo en el lazo caliente. */
export type Perm = Uint8Array;

export function createPerm(draw: rng.Draw): Perm {
  const base: number[] = [];
  for (let i = 0; i < 256; i++) base.push(i);
  draw.shuffle(base);
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255] ?? 0;
  return perm;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function grad(hash: number, x: number, y: number, z: number): number {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}

/** Ruido en ≈[−1, 1], continuo, con período 256 en cada eje. */
export function noise3(perm: Perm, x: number, y: number, z: number): number {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const fz = Math.floor(z);
  const X = fx & 255;
  const Y = fy & 255;
  const Z = fz & 255;
  const dx = x - fx;
  const dy = y - fy;
  const dz = z - fz;
  const u = fade(dx);
  const v = fade(dy);
  const w = fade(dz);
  const A = (perm[X] ?? 0) + Y;
  const AA = (perm[A] ?? 0) + Z;
  const AB = (perm[A + 1] ?? 0) + Z;
  const B = (perm[X + 1] ?? 0) + Y;
  const BA = (perm[B] ?? 0) + Z;
  const BB = (perm[B + 1] ?? 0) + Z;
  const x1 = dx - 1;
  const y1 = dy - 1;
  const z1 = dz - 1;
  const g000 = grad(perm[AA] ?? 0, dx, dy, dz);
  const g100 = grad(perm[BA] ?? 0, x1, dy, dz);
  const g010 = grad(perm[AB] ?? 0, dx, y1, dz);
  const g110 = grad(perm[BB] ?? 0, x1, y1, dz);
  const g001 = grad(perm[AA + 1] ?? 0, dx, dy, z1);
  const g101 = grad(perm[BA + 1] ?? 0, x1, dy, z1);
  const g011 = grad(perm[AB + 1] ?? 0, dx, y1, z1);
  const g111 = grad(perm[BB + 1] ?? 0, x1, y1, z1);
  const x00 = g000 + u * (g100 - g000);
  const x10 = g010 + u * (g110 - g010);
  const x01 = g001 + u * (g101 - g001);
  const x11 = g011 + u * (g111 - g011);
  const y0 = x00 + v * (x10 - x00);
  const y1v = x01 + v * (x11 - x01);
  return y0 + w * (y1v - y0);
}

/** fBm "ridged": crestas afiladas (1 − |ruido|)², para cordilleras. Resultado en [0, 1]. */
export function ridged3(
  perm: Perm,
  x: number,
  y: number,
  z: number,
  octaves: number,
  gain: number,
) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    const r = 1 - Math.abs(noise3(perm, x * f, y * f, z * f));
    sum += amp * r * r;
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

/**
 * Coordenadas del cilindro de cada columna: el ruido 3D se muestrea en (cx, cy, y) con radio
 * `width / 2π`, así 1 celda de arco = 1 unidad (ruido isótropo) y la columna 0 es vecina de la
 * `width − 1`.
 */
export function cylinderColumns(width: number): {
  readonly cx: Float64Array;
  readonly cy: Float64Array;
} {
  const radius = width / math.TAU;
  const cx = new Float64Array(width);
  const cy = new Float64Array(width);
  for (let x = 0; x < width; x++) {
    const theta = (math.TAU * x) / width;
    cx[x] = radius * math.cos(theta);
    cy[x] = radius * math.sin(theta);
  }
  return { cx, cy };
}

/**
 * Gradientes de Perlin por componente: lo mismo que `grad` pero como producto, sin ramas que el
 * procesador no puede anticipar.
 */
const GRAD_X = Float64Array.of(1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, 0, -1, 0);
const GRAD_Y = Float64Array.of(1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1);
const GRAD_Z = Float64Array.of(0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 1, 0, -1);

/** Lo que una octava repite en todas las filas: cubo del ruido, lugar adentro y suavizado, por columna. */
interface OctaveColumns {
  readonly cellX: Uint8Array;
  readonly cellY: Uint8Array;
  readonly dx: Float64Array;
  readonly dy: Float64Array;
  readonly u: Float64Array;
  readonly v: Float64Array;
}

function octaveColumns(
  cx: Float64Array,
  cy: Float64Array,
  frequency: number,
  lacunarity: number,
): OctaveColumns {
  const n = cx.length;
  const c = {
    cellX: new Uint8Array(n),
    cellY: new Uint8Array(n),
    dx: new Float64Array(n),
    dy: new Float64Array(n),
    u: new Float64Array(n),
    v: new Float64Array(n),
  };
  for (let i = 0; i < n; i++) {
    const x = (cx[i] ?? 0) * frequency * lacunarity;
    const y = (cy[i] ?? 0) * frequency * lacunarity;
    const dx = x - Math.floor(x);
    const dy = y - Math.floor(y);
    c.cellX[i] = Math.floor(x) & 255;
    c.cellY[i] = Math.floor(y) & 255;
    c.dx[i] = dx;
    c.dy[i] = dy;
    c.u[i] = fade(dx);
    c.v[i] = fade(dy);
  }
  return c;
}

/** `noise3` en toda una fila (mismos bits): `z` es igual para todas las columnas. */
function noiseRow(perm: Perm, c: OctaveColumns, z: number, out: Float64Array): void {
  const Z = Math.floor(z) & 255;
  const dz = z - Math.floor(z);
  const z1 = dz - 1;
  const w = fade(dz);
  let cellX = -1;
  let cellY = -1;
  // Gradiente de cada vértice del cubo; las columnas seguidas suelen compartirlo.
  let h000 = 0;
  let h100 = 0;
  let h010 = 0;
  let h110 = 0;
  let h001 = 0;
  let h101 = 0;
  let h011 = 0;
  let h111 = 0;
  for (let i = 0; i < out.length; i++) {
    const X = c.cellX[i] ?? 0;
    const Y = c.cellY[i] ?? 0;
    if (X !== cellX || Y !== cellY) {
      cellX = X;
      cellY = Y;
      const A = (perm[X] ?? 0) + Y;
      const AA = (perm[A] ?? 0) + Z;
      const AB = (perm[A + 1] ?? 0) + Z;
      const B = (perm[X + 1] ?? 0) + Y;
      const BA = (perm[B] ?? 0) + Z;
      const BB = (perm[B + 1] ?? 0) + Z;
      h000 = (perm[AA] ?? 0) & 15;
      h100 = (perm[BA] ?? 0) & 15;
      h010 = (perm[AB] ?? 0) & 15;
      h110 = (perm[BB] ?? 0) & 15;
      h001 = (perm[AA + 1] ?? 0) & 15;
      h101 = (perm[BA + 1] ?? 0) & 15;
      h011 = (perm[AB + 1] ?? 0) & 15;
      h111 = (perm[BB + 1] ?? 0) & 15;
    }
    const dx = c.dx[i] ?? 0;
    const dy = c.dy[i] ?? 0;
    const u = c.u[i] ?? 0;
    const v = c.v[i] ?? 0;
    const x1 = dx - 1;
    const y1 = dy - 1;
    const g000 = (GRAD_X[h000] ?? 0) * dx + (GRAD_Y[h000] ?? 0) * dy + (GRAD_Z[h000] ?? 0) * dz;
    const g100 = (GRAD_X[h100] ?? 0) * x1 + (GRAD_Y[h100] ?? 0) * dy + (GRAD_Z[h100] ?? 0) * dz;
    const g010 = (GRAD_X[h010] ?? 0) * dx + (GRAD_Y[h010] ?? 0) * y1 + (GRAD_Z[h010] ?? 0) * dz;
    const g110 = (GRAD_X[h110] ?? 0) * x1 + (GRAD_Y[h110] ?? 0) * y1 + (GRAD_Z[h110] ?? 0) * dz;
    const g001 = (GRAD_X[h001] ?? 0) * dx + (GRAD_Y[h001] ?? 0) * dy + (GRAD_Z[h001] ?? 0) * z1;
    const g101 = (GRAD_X[h101] ?? 0) * x1 + (GRAD_Y[h101] ?? 0) * dy + (GRAD_Z[h101] ?? 0) * z1;
    const g011 = (GRAD_X[h011] ?? 0) * dx + (GRAD_Y[h011] ?? 0) * y1 + (GRAD_Z[h011] ?? 0) * z1;
    const g111 = (GRAD_X[h111] ?? 0) * x1 + (GRAD_Y[h111] ?? 0) * y1 + (GRAD_Z[h111] ?? 0) * z1;
    const x00 = g000 + u * (g100 - g000);
    const x10 = g010 + u * (g110 - g010);
    const x01 = g001 + u * (g101 - g001);
    const x11 = g011 + u * (g111 - g011);
    const y0 = x00 + v * (x10 - x00);
    const y1v = x01 + v * (x11 - x01);
    out[i] = y0 + w * (y1v - y0);
  }
}

/**
 * Suma de octavas (lacunaridad 2) en las filas [from, to) de `out`, que tienen que estar en 0. Con
 * `ridged`, cada octava es (1 − |ruido|)², como en `ridged3`.
 */
function addOctaves(
  perm: Perm,
  width: number,
  frequency: number,
  octaves: number,
  gain: number,
  ridged: boolean,
  rows: readonly (readonly [number, number])[],
  out: Float64Array,
): void {
  const { cx, cy } = cylinderColumns(width);
  const row = new Float64Array(width);
  let amp = 1;
  let norm = 0;
  let lacunarity = 1;
  for (let o = 0; o < octaves; o++) {
    const columns = octaveColumns(cx, cy, frequency, lacunarity);
    for (const [from, to] of rows) {
      for (let y = from; y < to; y++) {
        noiseRow(perm, columns, y * frequency * lacunarity, row);
        const start = y * width;
        for (let x = 0; x < width; x++) {
          const value = row[x] ?? 0;
          const r = 1 - Math.abs(value);
          out[start + x] = (out[start + x] ?? 0) + (ridged ? amp * r * r : amp * value);
        }
      }
    }
    norm += amp;
    amp *= gain;
    lacunarity *= 2;
  }
  for (const [from, to] of rows) {
    for (let i = from * width; i < to * width; i++) out[i] = (out[i] ?? 0) / norm;
  }
}

/**
 * fBm en toda la grilla (`wavelength` en celdas), ≈[−1, 1]. Con `coarse` > 1 se calcula en una
 * grilla más gruesa y se interpola: para ruido suave da casi lo mismo por una fracción del costo.
 */
export function fbmField(
  perm: Perm,
  g: Grid,
  wavelength: number,
  octaves: number,
  gain: number,
  coarse = 1,
): Float64Array {
  const c = { width: g.width / coarse, height: g.height / coarse };
  const out = new Float64Array(c.width * c.height);
  addOctaves(perm, c.width, coarse / wavelength, octaves, gain, false, [[0, c.height]], out);
  return coarse === 1 ? out : resample(c, out, g);
}

/**
 * Crestas (`ridged3`) en las filas pedidas de la grilla, sin repetir (`wavelength` en celdas); 1 en
 * el resto.
 */
export function ridgedField(
  perm: Perm,
  g: Grid,
  wavelength: number,
  octaves: number,
  gain: number,
  rows: readonly (readonly [number, number])[],
): Float64Array {
  const out = new Float64Array(g.width * g.height).fill(1);
  for (const [from, to] of rows) out.fill(0, from * g.width, to * g.width);
  addOctaves(perm, g.width, 1 / wavelength, octaves, gain, true, rows, out);
  return out;
}
