// Provincias inundables (P3.9, D75): la plataforma continental que estaba en seco al empezar la
// historia y que el mar cubre después. Cada provincia es entera permanente o inundable. La franja
// pegada a la costa de hoy no es provincia aparte: se pinta con la de al lado, sin contar en sus
// datos.
import { DEGLACIATION, PROVINCES } from './config';
import type { Crossing } from './crossings';
import { floodYearOf } from './deglaciation';
import type { Links } from './graph';
import { Water } from './hydrology';
import { type Grid, neighbor, wrapDx } from './raster';
import { assignRegions, mergeSmallRegions, placeSeeds } from './regions';

/** Sub-stream de `worldgenProvinces` (no reasignar). */
const SUB_FLOODLAND_SEEDS = 6;

const KEY = 65536;

export interface FloodlandInput {
  readonly elevation: Float32Array;
  readonly water: Uint8Array;
  /** 1 = plataforma en seco al empezar (`exposedShelf`). */
  readonly exposed: Uint8Array;
  /** Celda de tierra más cercana (`nearestShore`). */
  readonly shore: Int32Array;
  /** Provincias permanentes por celda (0 = agua) y cuántas son. */
  readonly province: Uint16Array;
  readonly count: number;
  /** Cómo se comunican las permanentes con el mar de hoy. */
  readonly links: Links;
}

export interface Floodlands {
  /** Permanentes e inundables, sin las franjas: de acá salen los datos de cada provincia. */
  readonly region: Uint16Array;
  /** Lo mismo con las franjas de costa pintadas: de quién era cada celda al empezar. */
  readonly painted: Uint16Array;
  /** Permanentes + inundables. Las inundables llevan los ids más altos. */
  readonly count: number;
  /** Año en que la cubre el mar, por provincia; 0 = nunca. */
  readonly floodYear: Int32Array;
  /** Altura (m) sobre la que una provincia inundable sigue en seco hasta ese año. */
  readonly dryAboveM: Float32Array;
  /** Fronteras de tierra de las inundables: par (a·65536 + b, a < b) → lados de celda. */
  readonly borders: ReadonlyMap<number, number>;
  /** Cruces de agua que unen al resto a las que no tocan ninguna permanente. */
  readonly straits: readonly Crossing[];
}

/** Distancia (celdas) de una celda a otra. */
function cellsApart(g: Grid, a: number, b: number): number {
  const ax = a % g.width;
  const bx = b % g.width;
  const dx = wrapDx(g.width, ax, bx);
  const dy = (b - bx - (a - ax)) / g.width;
  return Math.sqrt(dx * dx + dy * dy);
}

export function assignFloodlands(
  seed: number,
  g: Grid,
  cellKm: number,
  input: FloodlandInput,
): Floodlands {
  const { elevation, water, exposed, shore, province, count: permanent } = input;
  const n = province.length;
  let landCells = 0;
  for (const w of water) if (w === Water.land) landCells++;
  const meanCells = landCells / permanent;

  // Las franjas son de la provincia de la costa; el resto se siembra y crece por su cuenta.
  const belt = DEGLACIATION.beltKm / cellKm;
  const open = new Uint8Array(n);
  const candidates: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!exposed[i]) continue;
    const from = shore[i] ?? -1;
    if (from >= 0 && cellsApart(g, from, i) <= belt) continue;
    open[i] = 1;
    candidates.push(i);
  }
  const own = new Uint16Array(n);
  const seeds = placeSeeds(g, {
    target: candidates.length / meanCells,
    keepSpacing: true,
    candidates: Int32Array.from(candidates),
    seed,
    sub: SUB_FLOODLAND_SEEDS,
  });
  const minCells = Math.ceil(DEGLACIATION.minShare * meanCells);
  const grown = mergeSmallRegions(g, own, assignRegions(g, seeds, own, open), minCells);
  const size = new Uint32Array(grown + 1);
  const reach = new Float32Array(grown + 1); // hasta dónde llega mar adentro (celdas)
  for (let i = 0; i < n; i++) {
    const r = own[i] ?? 0;
    if (r === 0) continue;
    size[r] = (size[r] ?? 0) + 1;
    const from = shore[i] ?? -1;
    reach[r] = Math.max(reach[r] ?? 0, from < 0 ? Infinity : cellsApart(g, from, i));
  }
  const bridges = findBridges(g, own, input);

  // Lo chico y lo angosto es franja; las demás reciben id a continuación de las permanentes.
  const id = new Uint32Array(grown + 1);
  let count = permanent;
  for (let r = 1; r <= grown; r++) {
    const cells = size[r] ?? 0;
    const wide = cells >= minCells && (reach[r] ?? 0) * cellKm >= DEGLACIATION.minReachKm;
    if (wide || bridges.has(r)) id[r] = ++count;
  }
  const paint = (): Uint16Array => {
    const out = province.slice();
    for (let i = 0; i < n; i++) {
      if (!exposed[i]) continue;
      const flooded = id[own[i] ?? 0] ?? 0;
      const from = shore[i] ?? -1;
      out[i] = flooded !== 0 ? flooded : from < 0 ? 0 : (province[from] ?? 0);
    }
    return out;
  };
  let painted = paint();
  let joined = connect(g, cellKm, painted, shore, province, permanent, count);
  if (joined.adrift.size > 0) {
    // Bancos en alta mar adonde nadie podía llegar: no son provincias.
    let next = permanent;
    for (let r = 1; r <= grown; r++) {
      const old = id[r] ?? 0;
      if (old !== 0) id[r] = joined.adrift.has(old) ? 0 : ++next;
    }
    count = next;
    painted = paint();
    joined = connect(g, cellKm, painted, shore, province, permanent, count);
  }

  const region = province.slice();
  const heights: number[][] = Array.from({ length: count - permanent }, () => []);
  for (let i = 0; i < n; i++) {
    const p = painted[i] ?? 0;
    if (p <= permanent) continue;
    region[i] = p;
    heights[p - permanent - 1]?.push(elevation[i] ?? 0);
  }
  const floodYear = new Int32Array(count + 1);
  const dryAboveM = new Float32Array(count + 1).fill(-Infinity);
  heights.forEach((list, k) => {
    list.sort((a, b) => a - b);
    const height = list[Math.floor(DEGLACIATION.floodedShare * list.length)] ?? 0;
    dryAboveM[permanent + 1 + k] = height;
    floodYear[permanent + 1 + k] = floodYearOf(height);
  });
  return {
    region,
    painted,
    count,
    floodYear,
    dryAboveM,
    borders: joined.borders,
    straits: joined.straits,
  };
}

/** Regiones que unen por tierra provincias que con el mar de hoy no se comunican. */
function findBridges(g: Grid, own: Uint16Array, input: FloodlandInput): Set<number> {
  const { exposed, shore, province, links } = input;
  const straits = new Set(links.straits.map(({ a, b }) => a * KEY + b));
  const banks = new Map<number, Set<number>>();
  for (let i = 0; i < own.length; i++) {
    const r = own[i] ?? 0;
    if (r === 0) continue;
    for (let k = 0; k < 8; k += 2) {
      const j = neighbor(g, i, k);
      if (j < 0 || own[j] !== 0 || (!exposed[j] && province[j] === 0)) continue;
      const p = province[shore[j] ?? -1] ?? 0;
      if (p !== 0) banks.set(r, (banks.get(r) ?? new Set<number>()).add(p));
    }
  }
  const out = new Set<number>();
  for (const [r, touched] of banks) {
    const list = [...touched].sort((a, b) => a - b);
    const apart = list.some((a, k) =>
      list.slice(k + 1).some((b) => !links.near(a, b) && !straits.has(a * KEY + b)),
    );
    if (apart) out.add(r);
  }
  return out;
}

/**
 * Con quién limita cada provincia inundable. Un grupo que no toca ninguna permanente se une a la
 * costa más cercana por un estrecho; si está demasiado lejos, queda a la deriva.
 */
function connect(
  g: Grid,
  cellKm: number,
  painted: Uint16Array,
  shore: Int32Array,
  province: Uint16Array,
  permanent: number,
  count: number,
): {
  readonly borders: Map<number, number>;
  readonly straits: Crossing[];
  readonly adrift: Set<number>;
} {
  const { width, height } = g;
  const borders = new Map<number, number>();
  const group = Uint32Array.from({ length: count + 1 }, (_, p) => (p <= permanent ? 0 : p));
  const find = (start: number): number => {
    let p = start;
    while ((group[p] ?? p) !== p) p = group[p] ?? p;
    return p;
  };
  const add = (a: number, b: number) => {
    if (a === b || a === 0 || b === 0 || (a <= permanent && b <= permanent)) return;
    const key = a < b ? a * KEY + b : b * KEY + a;
    borders.set(key, (borders.get(key) ?? 0) + 1);
    const p = find(a);
    const q = find(b);
    group[Math.max(p, q)] = Math.min(p, q);
  };
  const nearest = new Map<number, { cells: number; from: number; cell: number }>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const a = painted[i] ?? 0;
      add(a, painted[y * width + ((x + 1) % width)] ?? 0);
      if (y + 1 < height) add(a, painted[i + width] ?? 0);
    }
  }
  // El grupo 0 es el de las permanentes: los demás están rodeados de agua.
  for (let i = 0; i < painted.length; i++) {
    const p = painted[i] ?? 0;
    const from = shore[i] ?? -1;
    if (p <= permanent || from < 0 || find(p) === 0) continue;
    const cells = cellsApart(g, from, i);
    const best = nearest.get(find(p));
    if (best === undefined || cells < best.cells) nearest.set(find(p), { cells, from, cell: i });
  }
  const straits: Crossing[] = [];
  const adrift = new Set<number>();
  for (let p = permanent + 1; p <= count; p++) {
    const root = find(p);
    if (root === 0) continue;
    const link = nearest.get(root);
    const km = link ? Math.max(0, link.cells - 1) * cellKm : Infinity;
    if (link === undefined || km > PROVINCES.straitMaxKm) adrift.add(p);
    else if (root === p)
      straits.push({
        a: province[link.from] ?? 0,
        b: painted[link.cell] ?? 0,
        km,
        cell: link.cell,
      });
  }
  return { borders, straits, adrift };
}
