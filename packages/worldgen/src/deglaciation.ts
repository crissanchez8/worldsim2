// Final de la última glaciación (P3.9, D75): nivel del mar por año, qué parte de la plataforma
// continental estaba en seco al empezar, los ríos que la cruzaban y el hielo que se retira.
import { math } from '@ws/core';
import { DEGLACIATION } from './config';
import { MinHeap } from './heap';
import { Water } from './hydrology';
import { type Grid, latitudeOf, neighbor, NO_DIR } from './raster';

const CURVE = DEGLACIATION.seaLevel;
/** Nivel más bajo de la historia (m): el del año en que empieza. */
export const LOWEST_SEA_M: number = CURVE[0][1];

/** Nivel del mar de un año (m; 0 = el de hoy). */
export function seaLevelAt(year: number): number {
  let [fromYear, from]: readonly [number, number] = CURVE[0];
  if (year <= fromYear) return from;
  for (const [toYear, to] of CURVE) {
    if (year < toYear) return from + ((to - from) * (year - fromYear)) / (toYear - fromYear);
    [fromYear, from] = [toYear, to];
  }
  return from;
}

/** Primer año en que el mar tapa una tierra a esa altura (m); 0 = nunca. */
export function floodYearOf(elevationM: number): number {
  if (elevationM >= 0) return 0;
  let [low, high]: [number, number] = [CURVE[0][0], CURVE[CURVE.length - 1]?.[0] ?? 0];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (seaLevelAt(middle) > elevationM) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** Parte del deshielo que ya pasó (fraction): 0 al empezar, 1 con el mar en su nivel de hoy. */
export function meltedShare(year: number): number {
  return 1 - seaLevelAt(year) / LOWEST_SEA_M;
}

/** 1 en las celdas hoy bajo el mar que al empezar la historia eran tierra. */
export function exposedShelf(elevation: Float32Array, water: Uint8Array): Uint8Array {
  const out = new Uint8Array(water.length);
  for (let i = 0; i < out.length; i++)
    if (water[i] === Water.ocean && (elevation[i] ?? 0) >= LOWEST_SEA_M) out[i] = 1;
  return out;
}

/**
 * Alarga los ríos sobre la plataforma en seco hasta la costa de entonces. Cada celda desagua hacia
 * la vecina por la que el agua sale más bajo (inundación desde el mar); un mar interior que estaba
 * seco del todo junta sus ríos en su punto más hondo. Modifica `flow` y `flowDir` ahí.
 */
export function extendRivers(
  g: Grid,
  elevation: Float32Array,
  water: Uint8Array,
  exposed: Uint8Array,
  flow: Float32Array,
  flowDir: Uint8Array,
): void {
  const order: number[] = [];
  const seen = new Uint8Array(exposed.length);
  const heap = new MinHeap();
  const drain = () => {
    while (heap.size > 0) {
      const level = heap.peekKey();
      const i = heap.pop();
      order.push(i);
      for (let k = 0; k < 8; k++) {
        const j = neighbor(g, i, k);
        if (j < 0 || !exposed[j] || seen[j]) continue;
        seen[j] = 1;
        flowDir[j] = (k + 4) % 8;
        heap.push(j, Math.max(level, elevation[j] ?? 0));
      }
    }
  };
  const cells: number[] = [];
  for (let i = 0; i < exposed.length; i++) if (exposed[i]) cells.push(i);
  // Salidas al mar: la vecina más honda que ya estaba bajo el agua.
  for (const i of cells) {
    let deepest = 0;
    for (let k = 0; k < 8; k++) {
      const j = neighbor(g, i, k);
      if (j < 0 || exposed[j] || water[j] !== Water.ocean || (elevation[j] ?? 0) >= deepest)
        continue;
      deepest = elevation[j] ?? 0;
      flowDir[i] = k;
      seen[i] = 1;
    }
    if (seen[i]) heap.push(i, elevation[i] ?? 0);
  }
  drain();
  for (const start of cells) {
    if (seen[start]) continue;
    const basin = [start];
    const inside = new Set(basin);
    let lowest = start;
    for (const i of basin) {
      if ((elevation[i] ?? 0) < (elevation[lowest] ?? 0)) lowest = i;
      for (let k = 0; k < 8; k++) {
        const j = neighbor(g, i, k);
        if (j < 0 || !exposed[j] || inside.has(j)) continue;
        inside.add(j);
        basin.push(j);
      }
    }
    seen[lowest] = 1;
    flowDir[lowest] = NO_DIR;
    heap.push(lowest, elevation[lowest] ?? 0);
    drain();
  }
  // `flow` ya trae en cada boca lo que llega de tierra: se lleva aguas abajo.
  for (const i of order.reverse()) {
    const down = flowDir[i] === NO_DIR ? -1 : neighbor(g, i, flowDir[i] ?? 0);
    if (down >= 0) flow[down] = (flow[down] ?? 0) + (flow[i] ?? 0);
  }
}

/**
 * Hielo continental (score [0, 255]): hasta qué parte del deshielo (`meltedShare` × 255) sigue
 * tapada cada celda; 0 = nunca tuvo. Se forma donde el verano no alcanza a derretir la nieve del
 * invierno; donde casi no nieva, como en Siberia, no llega a juntarse.
 */
export function iceCover(
  g: Grid,
  temperature: Float32Array,
  tempAmplitude: Float32Array,
  precipitation: Float32Array,
  water: Uint8Array,
  exposed: Uint8Array,
): Uint8Array {
  const D = DEGLACIATION;
  const out = new Uint8Array(water.length);
  for (let i = 0; i < out.length; i++) {
    if (water[i] === Water.ocean && !exposed[i]) continue;
    const lat = math.sin((latitudeOf(g.height, Math.floor(i / g.width)) * math.PI) / 180);
    const cooling = math.lerp(D.equatorCoolingC, D.poleCoolingC, lat * lat);
    const summer = (temperature[i] ?? 0) + (tempAmplitude[i] ?? 0);
    const snow = math.smoothstep(D.iceFromMm, D.iceFullMm, precipitation[i] ?? 0);
    const cover = 1 - (summer - D.iceSummerC) / (cooling * Math.max(snow, 1e-6));
    out[i] = Math.round(255 * math.clamp01(cover));
  }
  return out;
}
