// Regiones del ráster (provincias y zonas marítimas): semillas espaciadas sin dejar huecos, con
// separación variable (P3.10), y crecimiento por costo mínimo (Dijkstra multi-fuente). Las masas
// sin semilla (islas) reciben la suya: toda celda transitable queda asignada y cada región es conexa.
import { rng } from '@ws/core';
import { MinHeap } from './heap';
import { D8_DX, D8_DY, type Grid } from './raster';

export interface SeedOptions {
  /** Regiones objetivo (count). */
  readonly target: number;
  /** Celdas elegibles. */
  readonly candidates: Int32Array;
  /** Superficie de la región de cada celda, relativa a las demás (ratio). Sin ella, todas iguales. */
  readonly size?: (cell: number) => number;
  /** Preferencia por celda en [0, 1]: las mejores se ofrecen antes como semilla. */
  readonly quality?: Float32Array;
  /**
   * Mantiene la separación de una región redonda aunque salgan más semillas que `target`: en una
   * franja angosta las regiones quedan más chicas en vez de alargadas.
   */
  readonly keepSpacing?: boolean;
  /** Coordenadas del RNG: seed del mundo y sub-stream de `worldgenProvinces`. */
  readonly seed: number;
  readonly sub: number;
}

const TWO_32 = 0x1_0000_0000;
/** Correcciones de la cantidad de semillas (count) y desvío que se acepta (fraction). */
const MAX_CORRECTIONS = 3;
const COUNT_TOLERANCE = 0.05;

/**
 * Superficie media de una región sobre el cuadrado de la separación mínima entre semillas (ratio):
 * discos que no se tocan y ya no dejan lugar para otro cubren el 54,7 % del plano.
 */
const AREA_PER_SPACING = Math.PI / (4 * 0.547);

/**
 * Semillas separadas según el tamaño de cada región y sin huecos: se ofrecen todas las celdas, en
 * orden al azar, y entra cada una que no esté demasiado cerca de otra. Devuelve las celdas en
 * orden creciente.
 */
export function placeSeeds(g: Grid, opts: SeedOptions): Int32Array {
  const { candidates, target } = opts;
  if (candidates.length === 0 || target <= 0) return new Int32Array(0);
  const order = shuffled(candidates, opts);
  // Superficie base para que la suma de 1/superficie dé la cantidad pedida.
  let density = 0;
  for (const c of candidates) density += 1 / (opts.size?.(c) ?? 1);
  let base = density / target;
  let seeds = coverWithSeeds(g, order, base, opts.size);
  if (opts.keepSpacing) return Int32Array.from(seeds).sort((a, b) => a - b);
  // Las costas cortan los discos y entran más semillas: se corrige con lo que salió.
  for (let round = 0; round < MAX_CORRECTIONS; round++) {
    const excess = seeds.length / target;
    if (Math.abs(excess - 1) <= COUNT_TOLERANCE) break;
    base *= excess;
    seeds = coverWithSeeds(g, order, base, opts.size);
  }
  return Int32Array.from(seeds).sort((a, b) => a - b);
}

/** Las celdas al azar; primero, un sorteo que favorece a las de mejor calidad. */
function shuffled(candidates: Int32Array, { seed, sub, quality }: SeedOptions): Int32Array {
  const stream = rng.Streams.worldgenProvinces;
  const order = Int32Array.from(candidates);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor((rng.rngUint32(seed, stream, sub, i, 0, 0) / TWO_32) * (i + 1));
    const c = order[i] ?? 0;
    order[i] = order[j] ?? 0;
    order[j] = c;
  }
  if (!quality) return order;
  const out = new Int32Array(order.length);
  const later = new Int32Array(order.length);
  let [a, b] = [0, 0];
  for (const c of order) {
    if (rng.rngUint32(seed, stream, sub, c, 0, 1) / TWO_32 < (quality[c] ?? 0)) out[a++] = c;
    else later[b++] = c;
  }
  out.set(later.subarray(0, b), a);
  return out;
}

/** Una pasada: cada semilla aceptada tapa el círculo que le corresponde y nadie más entra ahí. */
function coverWithSeeds(
  g: Grid,
  order: Int32Array,
  baseArea: number,
  size: ((cell: number) => number) | undefined,
): number[] {
  const { width, height } = g;
  const covered = new Uint8Array(width * height);
  const seeds: number[] = [];
  for (const c of order) {
    if (covered[c]) continue;
    seeds.push(c);
    const x = c % width;
    const y = (c - x) / width;
    const square = (baseArea * (size?.(c) ?? 1)) / AREA_PER_SPACING;
    const reach = Math.floor(Math.sqrt(square));
    for (let dy = -Math.min(reach, y); dy <= Math.min(reach, height - 1 - y); dy++) {
      const half = Math.min(Math.floor(Math.sqrt(square - dy * dy)), width >> 1);
      const row = (y + dy) * width;
      for (let dx = -half; dx <= half; dx++) covered[row + ((x + dx + width) % width)] = 1;
    }
  }
  return seeds;
}

/**
 * Fusiona las regiones de menos de `minCells` celdas con su vecina 4-conexa de frontera más larga
 * (a igual frontera, la de id menor), en orden de id y en pasadas hasta que no quede ninguna con
 * vecinas; después renumera 1..k conservando el orden. Las que no tienen vecinas (islas) quedan.
 * Devuelve la cantidad nueva de regiones.
 */
export function mergeSmallRegions(
  g: Grid,
  owner: Uint16Array,
  count: number,
  minCells: number,
): number {
  const { width, height } = g;
  const alias = new Uint32Array(count + 1);
  for (let p = 0; p <= count; p++) alias[p] = p;
  const find = (start: number): number => {
    let p = start;
    while ((alias[p] ?? p) !== p) {
      const up = alias[p] ?? p;
      alias[p] = alias[up] ?? up;
      p = up;
    }
    return p;
  };
  const MAX_PASSES = 4;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const cells = new Uint32Array(count + 1);
    for (const id of owner) if (id !== 0) cells[find(id)] = (cells[find(id)] ?? 0) + 1;
    const small: number[] = [];
    const isSmall = new Uint8Array(count + 1);
    for (let p = 1; p <= count; p++) {
      const c = cells[p] ?? 0;
      if (c > 0 && c < minCells) {
        small.push(p);
        isSmall[p] = 1;
      }
    }
    if (small.length === 0) break;
    const shared = new Map<number, Map<number, number>>();
    const touch = (p: number, j: number) => {
      const q = find(owner[j] ?? 0);
      if (q === 0 || q === p) return;
      const m = shared.get(p) ?? new Map<number, number>();
      m.set(q, (m.get(q) ?? 0) + 1);
      shared.set(p, m);
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const p = find(owner[i] ?? 0);
        if (p === 0 || !isSmall[p]) continue;
        touch(p, y * width + ((x + 1) % width));
        touch(p, y * width + ((x + width - 1) % width));
        if (y > 0) touch(p, i - width);
        if (y + 1 < height) touch(p, i + width);
      }
    }
    let merged = 0;
    for (const p of small) {
      let best = 0;
      let bestEdges = 0;
      for (const [q, edges] of shared.get(p) ?? []) {
        if (edges > bestEdges || (edges === bestEdges && q < best)) {
          best = q;
          bestEdges = edges;
        }
      }
      const target = find(best);
      if (target === 0 || target === find(p)) continue;
      alias[find(p)] = target;
      merged++;
    }
    if (merged === 0) break;
  }
  const newId = new Uint16Array(count + 1);
  let next = 0;
  for (let p = 1; p <= count; p++) if (find(p) === p) newId[p] = ++next;
  for (let i = 0; i < owner.length; i++) {
    const id = owner[i] ?? 0;
    if (id !== 0) owner[i] = newId[find(id)] ?? 0;
  }
  return next;
}

/** Costo de pasar de la celda `from` a su vecina D8 `to` (dirección k). */
export type StepCost = (from: number, to: number, k: number) => number;

/**
 * Crecimiento por costo mínimo desde varias semillas a la vez. `owner` recibe el id de región
 * (`firstId` + índice de la semilla) en cada celda transitable alcanzada. A igual costo gana la
 * semilla que llegó primero según el orden total del montículo (costo, celda).
 */
export function growRegions(
  g: Grid,
  seeds: Int32Array,
  firstId: number,
  owner: Uint16Array,
  passable: Uint8Array,
  cost: StepCost,
  dist: Float64Array,
): void {
  const { width, height } = g;
  const heap = new MinHeap(seeds.length * 4);
  seeds.forEach((c, k) => {
    dist[c] = 0;
    owner[c] = firstId + k;
    heap.push(c, 0);
  });
  while (heap.size > 0) {
    const key = heap.peekKey();
    const c = heap.pop();
    if (key > (dist[c] ?? 0)) continue; // entrada vieja (sin decrease-key)
    const x = c % width;
    const y = (c - x) / width;
    for (let k = 0; k < 8; k++) {
      const ny = y + (D8_DY[k] ?? 0);
      if (ny < 0 || ny >= height) continue;
      const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
      if (!passable[j]) continue;
      const nd = key + cost(c, j, k);
      if (nd < (dist[j] ?? Infinity)) {
        dist[j] = nd;
        owner[j] = owner[c] ?? 0;
        heap.push(j, nd);
      }
    }
  }
}

/** Pasos en recto y en diagonal del crecimiento parejo (÷5 = celdas) y baldes para ordenarlos. */
const EVEN_STRAIGHT = 5;
const EVEN_DIAGONAL = 7;
const EVEN_BUCKETS = 8;

/** Como `growRegions` con el mismo costo en todos lados: por baldes, sin montículo. */
function growEvenly(
  g: Grid,
  seeds: Int32Array,
  firstId: number,
  owner: Uint16Array,
  passable: Uint8Array,
  dist: Float64Array,
): void {
  const { width, height } = g;
  const buckets: number[][] = Array.from({ length: EVEN_BUCKETS }, () => []);
  seeds.forEach((c, k) => {
    dist[c] = 0;
    owner[c] = firstId + k;
    buckets[0]?.push(c);
  });
  let pending = seeds.length;
  for (let d = 0; pending > 0; d++) {
    const bucket = buckets[d % EVEN_BUCKETS] ?? [];
    pending -= bucket.length;
    for (const c of bucket) {
      if (dist[c] !== d) continue; // ya se alcanzó por un camino más corto
      const x = c % width;
      const y = (c - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        const nd = d + (k % 2 === 0 ? EVEN_STRAIGHT : EVEN_DIAGONAL);
        if (!passable[j] || nd >= (dist[j] ?? 0)) continue;
        dist[j] = nd;
        owner[j] = owner[c] ?? 0;
        buckets[nd % EVEN_BUCKETS]?.push(j);
        pending++;
      }
    }
    bucket.length = 0;
  }
}

/**
 * Asigna regiones a todo lo transitable: crece desde las semillas y después da una semilla a
 * cada componente que quedó sin región (la celda de más peso; a igual peso, la de índice menor).
 * Sin `cost`, todas las celdas cuestan lo mismo. Devuelve la cantidad de regiones (ids 1..count).
 */
export function assignRegions(
  g: Grid,
  seeds: Int32Array,
  owner: Uint16Array,
  passable: Uint8Array,
  cost?: StepCost,
  weight?: Float32Array,
): number {
  const { width, height } = g;
  const n = width * height;
  const dist = new Float64Array(n).fill(Infinity);
  const grow = (from: Int32Array, firstId: number) => {
    if (cost) growRegions(g, from, firstId, owner, passable, cost, dist);
    else growEvenly(g, from, firstId, owner, passable, dist);
  };
  grow(seeds, 1);
  let count = seeds.length;
  const stack: number[] = [];
  const seen = new Uint8Array(n);
  for (let start = 0; start < n; start++) {
    if (!passable[start] || owner[start] !== 0 || seen[start]) continue;
    // Componente sin región: la recorre para elegir su semilla.
    let best = start;
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const i = stack.pop() ?? 0;
      if (
        (weight?.[i] ?? 0) > (weight?.[best] ?? 0) ||
        ((weight?.[i] ?? 0) === (weight?.[best] ?? 0) && i < best)
      ) {
        best = i;
      }
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        if (!passable[j] || owner[j] !== 0 || seen[j]) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    if (count >= 0xffff) throw new Error('worldgen: más de 65.535 regiones');
    grow(Int32Array.of(best), count + 1);
    count++;
  }
  return count;
}
