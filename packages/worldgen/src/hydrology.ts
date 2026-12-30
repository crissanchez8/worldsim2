// Hidrología v2 (P3.5, DEVELOPMENT_PLAN §12.5): red de drenaje (`Router`), lagos por balance de agua
// (con salida, o cerrados y salados donde la evaporación gana), caudal en m³/s orden de Strahler,
// ríos navegables y llanuras de inundación.
import { HYDROLOGY, PLANET, TERRAIN } from './config';
import { MinHeap } from './heap';
import { D8_DX, D8_DY, D8_LENGTH, type Grid } from './raster';
import { Router } from './routing';

/** Tipo de agua de una celda. `salt` es un lago sin salida: ahí terminan sus ríos. */
export const Water = { land: 0, ocean: 1, lake: 2, salt: 3 } as const;

/** ¿Es un lago, dulce o salado? */
export function isLake(water: number | undefined): boolean {
  return water === Water.lake || water === Water.salt;
}

export interface Hydrology {
  /** `Water` por celda. */
  readonly water: Uint8Array;
  /** Caudal (m3_per_s): escorrentía propia más todo lo que llega de aguas arriba. */
  readonly flow: Float32Array;
  /** Desagüe D8 (0–7) de cada celda de tierra o lago con salida; NO_DIR en el resto. */
  readonly flowDir: Uint8Array;
  /** Orden de Strahler (count) de los ríos; 0 donde el caudal no llega a río. */
  readonly riverOrder: Uint8Array;
  /** 1 = río navegable: caudal suficiente y sin rápidos. */
  readonly navigable: Uint8Array;
  /** Parte de la celda que se inunda con las crecidas (score [0, 255]): limo que la hace fértil. */
  readonly floodplain: Uint8Array;
}

/** Escorrentía (fraction de la precipitación): más evaporación con más calor. */
export function runoffCoefficient(temperatureC: number): number {
  const c = HYDROLOGY.runoffBase - HYDROLOGY.runoffPerC * temperatureC;
  return Math.min(HYDROLOGY.runoffMax, Math.max(HYDROLOGY.runoffMin, c));
}

/** Evaporación de un espejo de agua (mm_per_year) según la temperatura media. */
export function lakeEvaporation(temperatureC: number): number {
  return Math.max(
    HYDROLOGY.lakeEvaporationMinMm,
    HYDROLOGY.lakeEvaporationMm + HYDROLOGY.lakeEvaporationPerC * temperatureC,
  );
}

interface Depression {
  readonly cells: Int32Array;
  readonly depth: number;
  /** Escorrentía que recibe (m3_per_s). */
  readonly inflow: number;
}

/**
 * Calcula el agua y el drenaje. Modifica `elevation` fuera del mar: queda la superficie (los lagos
 * a su nivel; las depresiones chicas, rellenas), así ningún tramo de río sube.
 */
export function computeHydrology(
  seed: number,
  g: Grid,
  elevation: Float32Array,
  ocean: Uint8Array,
  temperature: Float32Array,
  precipitation: Float32Array,
  cellKm: number,
): Hydrology {
  const n = g.width * g.height;
  const h = Float64Array.from(elevation);
  const water = new Uint8Array(n);
  /** Donde termina el agua: el océano y los lagos salados. */
  const sink = Uint8Array.from(ocean);
  for (let i = 0; i < n; i++) if (ocean[i]) water[i] = Water.ocean;
  /** mm_per_year en una celda → m3_per_s. */
  const toFlow = (cellKm * cellKm * 1000) / PLANET.secondsPerYear;
  const runoff = (i: number) =>
    (precipitation[i] ?? 0) * runoffCoefficient(temperature[i] ?? 0) * toFlow;
  /** Lo que pierde un espejo de agua (m3_per_s por celda; < 0 si llueve más de lo que evapora). */
  const loss = (i: number) =>
    (lakeEvaporation(temperature[i] ?? 0) - (precipitation[i] ?? 0)) * toFlow;

  const router = new Router(g, seed);
  const acc = new Float64Array(n);
  const seen = new Uint8Array(n);
  let depressions: Depression[] = [];
  // Cada lago salado cambia el drenaje a su alrededor: se rutea de nuevo hasta que no aparecen más.
  for (let pass = 0; pass < HYDROLOGY.saltPasses; pass++) {
    router.route(h, sink);
    for (let i = 0; i < n; i++) acc[i] = sink[i] ? 0 : runoff(i);
    router.accumulate(acc);
    depressions = findDepressions(router, h, sink, acc, seen);
    if (pass === HYDROLOGY.saltPasses - 1) break;
    let closed = 0;
    for (const d of depressions) {
      let need = 0;
      for (const i of d.cells) need += Math.max(0, loss(i));
      if (d.inflow >= need) continue;
      fillSaltLake(router, h, d, (d.inflow / need) * d.cells.length, water, sink);
      closed++;
    }
    if (closed === 0) break;
  }

  for (const d of depressions) for (const i of d.cells) water[i] = Water.lake;
  for (let i = 0; i < n; i++) {
    if (ocean[i]) continue;
    // Tope por abajo igual para todos: no cambia hacia dónde corre el agua.
    const surface = sink[i] ? (h[i] ?? 0) : (router.level[i] ?? 0);
    elevation[i] = Math.max(HYDROLOGY.minSurfaceM, surface);
  }
  absorbIslets(g, water);

  // Caudal con lo que pierden los lagos; nunca negativo.
  const { order, receiver, count, dir } = router;
  for (let i = 0; i < n; i++) acc[i] = sink[i] ? 0 : water[i] === Water.lake ? -loss(i) : runoff(i);
  const riverOrder = new Uint8Array(n);
  const ties = new Uint8Array(n);
  for (let p = count - 1; p >= 0; p--) {
    const i = order[p] ?? 0;
    const q = Math.max(0, acc[i] ?? 0);
    acc[i] = q;
    // Strahler: dos afluentes del mismo orden suman uno.
    let o = riverOrder[i] ?? 0;
    if ((ties[i] ?? 0) > 1) o++;
    if (o === 0 && q >= HYDROLOGY.riverMinFlow) o = 1;
    riverOrder[i] = o;
    const r = receiver[i] ?? -1;
    if (r < 0) continue;
    acc[r] = (acc[r] ?? 0) + q;
    if (o === 0) continue;
    if (o > (riverOrder[r] ?? 0)) {
      riverOrder[r] = o;
      ties[r] = 1;
    } else if (o === riverOrder[r]) ties[r] = (ties[r] ?? 0) + 1;
  }
  for (let i = 0; i < n; i++) if ((acc[i] ?? 0) < HYDROLOGY.riverMinFlow) riverOrder[i] = 0;
  const flow = Float32Array.from(acc);
  const flowDir = Uint8Array.from(dir);
  return {
    water,
    flow,
    flowDir,
    riverOrder,
    ...riverBanks(router, elevation, water, flow, cellKm),
  };
}

/** Qué ríos se navegan y qué tierras baja inunda cada uno: las dos dependen de su pendiente. */
function riverBanks(
  router: Router,
  elevation: Float32Array,
  water: Uint8Array,
  flow: Float32Array,
  cellKm: number,
): { navigable: Uint8Array; floodplain: Uint8Array } {
  const H = HYDROLOGY;
  const n = flow.length;
  const navigable = new Uint8Array(n);
  const floodplain = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const q = flow[i] ?? 0;
    if (water[i] !== Water.land || q < H.riverMinFlow) continue;
    const r = router.receiver[i] ?? -1;
    const here = elevation[i] ?? 0;
    const below = r < 0 ? 0 : (elevation[r] ?? 0);
    const slope = (here - below) / ((D8_LENGTH[router.dir[i] ?? 0] ?? 1) * cellKm);
    if (q >= H.navigableFlow && slope <= H.navigableMaxSlope) navigable[i] = 1;
    const reach = Math.sqrt(Math.min(1, q / H.floodFullFlow)) * (1 - slope / H.floodMaxSlope);
    if (reach <= 0) continue;
    const x = i % router.width;
    for (let k = -1; k < 8; k++) {
      const j = k < 0 ? i : router.neighbor(i, x, k);
      if (j < 0 || water[j] !== Water.land) continue;
      const above = Math.max(0, (elevation[j] ?? 0) - here) / H.floodReachM;
      const share = Math.round(255 * reach * Math.max(0, 1 - above));
      if (share > (floodplain[j] ?? 0)) floodplain[j] = share;
    }
  }
  return { navigable, floodplain };
}

/** Depresiones que alcanzan para un lago: cuerpos conexos bajo un mismo nivel de desborde. */
function findDepressions(
  router: Router,
  h: Float64Array,
  sink: Uint8Array,
  acc: Float64Array,
  seen: Uint8Array,
): Depression[] {
  const { order, level, count } = router;
  const out: Depression[] = [];
  const width = router.width;
  seen.fill(0);
  const body: number[] = [];
  for (let p = 0; p < count; p++) {
    const start = order[p] ?? 0;
    const at = level[start] ?? 0;
    if (seen[start] || at <= (h[start] ?? 0)) continue;
    body.length = 0;
    body.push(start);
    seen[start] = 1;
    let depth = 0;
    let inflow = 0;
    // `body` crece mientras se recorre.
    for (const i of body) {
      depth = Math.max(depth, at - (h[i] ?? 0));
      inflow = Math.max(inflow, acc[i] ?? 0);
      const x = i % width;
      for (let k = 0; k < 8; k++) {
        const j = router.neighbor(i, x, k);
        if (j < 0 || seen[j] || sink[j] || level[j] !== at || at <= (h[j] ?? 0)) continue;
        seen[j] = 1;
        body.push(j);
      }
    }
    if (body.length < HYDROLOGY.lakeMinCells || depth < HYDROLOGY.lakeMinDepthM) continue;
    out.push({ cells: Int32Array.from(body), depth, inflow });
  }
  return out;
}

/** Lago cerrado: crece desde lo más hondo hasta la superficie que su cuenca puede mantener. */
function fillSaltLake(
  router: Router,
  h: Float64Array,
  d: Depression,
  size: number,
  water: Uint8Array,
  sink: Uint8Array,
): void {
  const inside = new Set(d.cells);
  let lowest = d.cells[0] ?? 0;
  for (const i of d.cells) if ((h[i] ?? 0) < (h[lowest] ?? 0)) lowest = i;
  const heap = new MinHeap();
  heap.push(lowest, h[lowest] ?? 0);
  inside.delete(lowest);
  const target = Math.max(HYDROLOGY.lakeMinCells, Math.round(size));
  const lake: number[] = [];
  let surface = -Infinity;
  // Al llegar a la superficie pedida se completa el nivel: ninguna orilla queda bajo el agua.
  while (heap.size > 0 && (lake.length < target || heap.peekKey() <= surface)) {
    const i = heap.pop();
    lake.push(i);
    surface = Math.max(surface, h[i] ?? 0);
    const x = i % router.width;
    for (let k = 0; k < 8; k++) {
      const j = router.neighbor(i, x, k);
      if (!inside.delete(j)) continue;
      heap.push(j, h[j] ?? 0);
    }
  }
  for (const i of lake) {
    h[i] = surface;
    water[i] = Water.salt;
    sink[i] = 1;
  }
}

/**
 * Los lagos pueden dejar pedacitos de tierra aislados (sin vecinos de tierra): los que tienen
 * menos de `minLandmassCells` celdas pasan a ser lago (no quedan provincias de una celda).
 */
function absorbIslets(g: Grid, water: Uint8Array): void {
  const { width, height } = g;
  const seen = new Uint8Array(water.length);
  const stack: number[] = [];
  const component: number[] = [];
  for (let start = 0; start < water.length; start++) {
    if (seen[start] || water[start] !== Water.land) continue;
    seen[start] = 1;
    stack.push(start);
    component.length = 0;
    let touchesLake = false;
    while (stack.length > 0) {
      const i = stack.pop() ?? 0;
      component.push(i);
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        if (isLake(water[j])) touchesLake = true;
        if (seen[j] || water[j] !== Water.land) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    if (touchesLake && component.length < TERRAIN.minLandmassCells) {
      for (const i of component) water[i] = Water.lake;
    }
  }
}
