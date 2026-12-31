// Cruces de agua entre provincias (P3.10): el tramo de agua más corto entre cada par de costas
// enfrentadas, en km y en cualquier dirección. Los usan los estrechos del grafo y los
// archipiélagos. Cada celda de agua es de su costa más cercana; dos provincias quedan enfrentadas
// donde sus aguas se tocan, así que nunca se cruza "por encima" de una tercera.
import { PROVINCES, SEAS } from './config';
import { Water } from './hydrology';
import { D8_DX, D8_DY, type Grid, wrapDx } from './raster';

export interface Crossing {
  /** Provincias, con a < b. */
  readonly a: number;
  readonly b: number;
  /** Agua entre las dos costas (km). */
  readonly km: number;
  /** Celda de agua a mitad de camino. */
  readonly cell: number;
}

const KEY = 65536;

/**
 * Celda de tierra más cercana a cada celda (ella misma, si es tierra), hasta donde llegan las aguas
 * costeras y la mitad del cruce más largo que se mira; −1 en alta mar. Avanza desde la costa celda por celda.
 */
export function nearestShore(g: Grid, cellKm: number, water: Uint8Array): Int32Array {
  const { width, height } = g;
  const n = width * height;
  // Dos celdas más, para que los avances desde las dos costas se toquen.
  const reach = Math.max(PROVINCES.archipelagoKm / 2, SEAS.coastalKm) / cellKm + 2;
  const shore = new Int32Array(n).fill(-1);
  const best = new Float32Array(n).fill(reach * reach);
  let front: number[] = [];
  for (let i = 0; i < n; i++) {
    if (water[i] !== Water.land) continue;
    shore[i] = i;
    best[i] = 0;
    front.push(i);
  }
  while (front.length > 0) {
    const next: number[] = [];
    for (const i of front) {
      const from = shore[i] ?? 0;
      const fx = from % width;
      const fy = (from - fx) / width;
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const nx = (x + (D8_DX[k] ?? 0) + width) % width;
        const j = ny * width + nx;
        if (best[j] === 0) continue;
        const dx = wrapDx(width, fx, nx);
        const square = dx * dx + (ny - fy) * (ny - fy);
        if (square >= (best[j] ?? 0)) continue;
        best[j] = square;
        shore[j] = from;
        next.push(j);
      }
    }
    front = next;
  }
  return shore;
}

/** Cruces de hasta `maxKm` de agua, uno por par, en orden (a, b). */
export function findCrossings(
  g: Grid,
  cellKm: number,
  region: Uint16Array,
  shore: Int32Array,
  maxKm: number,
): Crossing[] {
  const { width, height } = g;
  // Distancias al cuadrado entre centros de celda: el agua cruzada es esa distancia menos una celda.
  const farthest = (maxKm / cellKm + 1) ** 2;
  const best = new Map<number, { square: number; cell: number }>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const from = shore[i] ?? -1;
      // Medio vecindario: E, SE, S y SO; cada par de celdas se mira una vez.
      for (let k = 0; k < 4; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        const to = shore[j] ?? -1;
        if (to === from || from < 0 || to < 0) continue;
        if (region[i] !== 0 && region[j] !== 0) continue; // tierra con tierra
        const p = region[from] ?? 0;
        const q = region[to] ?? 0;
        if (p === q) continue;
        const fx = from % width;
        const tx = to % width;
        const dx = wrapDx(width, fx, tx);
        const dy = (to - tx - (from - fx)) / width;
        const square = dx * dx + dy * dy;
        if (square > farthest) continue;
        const key = p < q ? p * KEY + q : q * KEY + p;
        const old = best.get(key);
        if (old === undefined || square < old.square)
          best.set(key, { square, cell: region[i] !== 0 ? j : i });
      }
    }
  }
  return [...best]
    .sort(([p], [q]) => p - q)
    .map(([key, c]) => ({
      a: Math.floor(key / KEY),
      b: key % KEY,
      km: Math.max(0, Math.sqrt(c.square) - 1) * cellKm,
      cell: c.cell,
    }));
}
