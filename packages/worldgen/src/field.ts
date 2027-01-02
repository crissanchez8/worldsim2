// Operaciones sobre campos del cilindro (wrap E-O, sin wrap N-S): desenfoque, distancia y
// remuestreo. Solo usan + − × ÷ y Math.sqrt/floor: dan los mismos bits en todo motor JS.
import { D8_DX, D8_DY, type Grid } from './raster';

/** Desenfoque de caja de radio `r` (celdas), por filas y columnas, in situ. */
function boxBlur(g: Grid, field: Float64Array, r: number, line: Float64Array): void {
  const { width, height } = g;
  const span = 2 * r + 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += field[row + ((k + width) % width)] ?? 0;
    for (let x = 0; x < width; x++) {
      line[x] = sum / span;
      const out = x - r;
      const next = x + r + 1;
      sum +=
        (field[row + (next >= width ? next - width : next)] ?? 0) -
        (field[row + (out < 0 ? out + width : out)] ?? 0);
    }
    for (let x = 0; x < width; x++) field[row + x] = line[x] ?? 0;
  }
  // Columnas, recorriendo por filas (contiguo en memoria): una suma móvil por columna.
  const sums = new Float64Array(width);
  const out = new Float64Array(field.length);
  for (let k = -r; k <= r; k++) {
    const row = clampRow(k, height) * width;
    for (let x = 0; x < width; x++) sums[x] = (sums[x] ?? 0) + (field[row + x] ?? 0);
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const add = clampRow(y + r + 1, height) * width;
    const drop = clampRow(y - r, height) * width;
    for (let x = 0; x < width; x++) {
      const sum = sums[x] ?? 0;
      out[row + x] = sum / span;
      sums[x] = sum + (field[add + x] ?? 0) - (field[drop + x] ?? 0);
    }
  }
  field.set(out);
}

function clampRow(y: number, height: number): number {
  return y < 0 ? 0 : y >= height ? height - 1 : y;
}

/** Desenfoque ≈gaussiano (tres cajas) de desvío `sigma` (celdas), in situ. */
export function gaussianBlur(g: Grid, field: Float64Array, sigma: number): void {
  // Tres cajas de radio r tienen varianza 3·((2r + 1)² − 1)/12.
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const line = new Float64Array(g.width);
  for (let pass = 0; pass < 3; pass++) boxBlur(g, field, Math.min(r, (g.width >> 1) - 1), line);
}

/** Suma `value` repartido entre las cuatro celdas que rodean (x, y). Fuera de los polos se pierde. */
export function splat(g: Grid, field: Float64Array, x: number, y: number, value: number): void {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  for (let b = 0; b < 2; b++) {
    const yy = y0 + b;
    if (yy < 0 || yy >= g.height) continue;
    const wy = b === 0 ? 1 - fy : fy;
    for (let a = 0; a < 2; a++) {
      const xx = (((x0 + a) % g.width) + g.width) % g.width;
      const i = yy * g.width + xx;
      field[i] = (field[i] ?? 0) + value * wy * (a === 0 ? 1 - fx : fx);
    }
  }
}

/** Valor bilineal en (x, y) (celdas; el centro de la celda i está en i). */
export function sample(g: Grid, field: Float64Array | Float32Array, x: number, y: number): number {
  const { width, height } = g;
  const x0 = Math.floor(x);
  const cy = y < 0 ? 0 : y > height - 1 ? height - 1 : y;
  const y0 = Math.min(height - 1, Math.floor(cy));
  const y1 = Math.min(height - 1, y0 + 1);
  const fx = x - x0;
  const fy = cy - y0;
  const xa = ((x0 % width) + width) % width;
  const xb = xa + 1 === width ? 0 : xa + 1;
  const top = (field[y0 * width + xa] ?? 0) * (1 - fx) + (field[y0 * width + xb] ?? 0) * fx;
  const low = (field[y1 * width + xa] ?? 0) * (1 - fx) + (field[y1 * width + xb] ?? 0) * fx;
  return top * (1 - fy) + low * fy;
}

/** Pasa un campo a otra grilla del mismo mundo (bilineal, alineando los centros de celda). */
export function resample(from: Grid, field: Float64Array | Float32Array, to: Grid): Float64Array {
  const out = new Float64Array(to.width * to.height);
  const s = from.width / to.width;
  for (let y = 0; y < to.height; y++) {
    const sy = (y + 0.5) * s - 0.5;
    for (let x = 0; x < to.width; x++) {
      out[y * to.width + x] = sample(from, field, (x + 0.5) * s - 0.5, sy);
    }
  }
  return out;
}

/**
 * Distancia euclídea (celdas) de cada celda a la fuente más cercana, propagando la posición de la
 * fuente por vecinos (barridos en las cuatro diagonales, con wrap). Infinity si no hay fuentes.
 */
export function distanceTo(g: Grid, isSource: (i: number) => boolean): Float32Array {
  return nearestSource(g, isSource).distance;
}

/** Como `distanceTo`, con la celda de la fuente más cercana (−1 si no hay fuentes). */
export function nearestSource(
  g: Grid,
  isSource: (i: number) => boolean,
): { readonly distance: Float32Array; readonly source: Int32Array } {
  const { width, height } = g;
  const n = width * height;
  const dx = new Int16Array(n);
  const dy = new Int16Array(n);
  const best = new Float32Array(n).fill(Infinity);
  for (let i = 0; i < n; i++) if (isSource(i)) best[i] = 0;
  const relax = (i: number, x: number, y: number, k: number) => {
    const ny = y + (D8_DY[k] ?? 0);
    if (ny < 0 || ny >= height) return;
    const nx = x + (D8_DX[k] ?? 0);
    const j = ny * width + (nx < 0 ? nx + width : nx >= width ? nx - width : nx);
    if (best[j] === Infinity) return;
    const ox = (dx[j] ?? 0) + (D8_DX[k] ?? 0);
    const oy = (dy[j] ?? 0) + (D8_DY[k] ?? 0);
    const d = ox * ox + oy * oy;
    if (d < (best[i] ?? 0)) {
      best[i] = d;
      dx[i] = ox;
      dy[i] = oy;
    }
  };
  // Dos vueltas completas: la segunda termina lo que cruza la costura E-O.
  for (let round = 0; round < 2; round++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        for (let k = 4; k < 8; k++) relax(i, x, y, k); // O, NO, N, NE
      }
      for (let x = width - 1; x >= 0; x--) relax(y * width + x, x, y, 0); // E
    }
    for (let y = height - 1; y >= 0; y--) {
      for (let x = width - 1; x >= 0; x--) {
        const i = y * width + x;
        for (let k = 0; k < 4; k++) relax(i, x, y, k); // E, SE, S, SO
      }
      for (let x = 0; x < width; x++) relax(y * width + x, x, y, 4); // O
    }
  }
  const source = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const d = best[i] ?? Infinity;
    if (d === Infinity) continue;
    const x = i % width;
    const sx = (((x + (dx[i] ?? 0)) % width) + width) % width;
    source[i] = ((i - x) / width + (dy[i] ?? 0)) * width + sx;
    best[i] = Math.sqrt(d);
  }
  return { distance: best, source };
}

/** Valor tal que la fracción de celdas con valor ≥ umbral sea `share` (histograma). */
export function thresholdFor(field: Float64Array, share: number, bins: number): number {
  let min = Infinity;
  let max = -Infinity;
  for (const v of field) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!(max > min)) return min;
  const counts = new Uint32Array(bins);
  const scale = bins / (max - min);
  for (const v of field) {
    const b = Math.min(bins - 1, Math.floor((v - min) * scale));
    counts[b] = (counts[b] ?? 0) + 1;
  }
  const target = share * field.length;
  let above = 0;
  for (let b = bins - 1; b >= 0; b--) {
    above += counts[b] ?? 0;
    if (above >= target) return min + b / scale;
  }
  return min;
}
