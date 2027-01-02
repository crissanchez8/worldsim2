// Relieve v2 (P3.1–P3.2): tectónica y erosión a media resolución, después detalle y erosión fina a
// resolución completa, y por último el nivel del mar que da la fracción de tierra pedida.
import type { MapTypes } from '@ws/content';
import { math, rng } from '@ws/core';
import { AGE, EROSION, TERRAIN } from './config';
import { erode, relaxSlopes } from './erosion';
import { resample, thresholdFor } from './field';
import { MinHeap } from './heap';
import { createPerm, fbmField, ridgedField } from './noise';
import { atAge, type WorldParams } from './params';
import { D8_DX, D8_DY, D8_LENGTH, type Grid } from './raster';
import { buildTectonics, type TectonicFields } from './tectonics';

type MapType = (typeof MapTypes.rows)[number];

export interface Terrain {
  /** m; 0 = nivel del mar. */
  readonly elevation: Float32Array;
  /** 1 = océano. Un mar cerrado y chico no cuenta: es una depresión de tierra (lago). */
  readonly ocean: Uint8Array;
  /** score [0, 255]. */
  readonly volcanism: Uint8Array;
  readonly seismicity: Uint8Array;
  readonly geology: Geology;
}

/** Origen de la roca por celda (score [0, 255]): decide suelos y yacimientos. */
export interface Geology {
  /** Cordillera joven o arco de islas. */
  readonly orogen: Uint8Array;
  /** Cordillera vieja, ya gastada. */
  readonly oldOrogen: Uint8Array;
  /** Cuenca que juntó sedimento. */
  readonly basin: Uint8Array;
}

const SUB_DETAIL = 1;
const SUB_GLACIAL = 2;
const SUB_DELTA = 3;

/** Etapas que avisa mientras trabaja. */
export type TerrainStage = 'plates' | 'relief' | 'erosion';

/** El relieve mientras se forma. Son los campos de trabajo del motor: se copian, no se tocan. */
export type TerrainSnapshot =
  | {
      readonly stage: 'plates';
      readonly tectonics: TectonicFields;
      /** m; 0 = nivel del mar. */
      readonly elevation: ArrayLike<number>;
    }
  | {
      readonly stage: 'relief' | 'erosion';
      readonly grid: Grid;
      readonly elevation: ArrayLike<number>;
      /** La etapa terminó y el relieve queda así. */
      readonly done: boolean;
    };

export function buildTerrain(
  { seed, landFraction, worldAge }: WorldParams,
  g: Grid,
  cellKm: number,
  type: MapType,
  stage: (name: TerrainStage) => void,
  inspect?: (snapshot: TerrainSnapshot) => void,
): Terrain {
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenErosion);
  stage('plates');
  const half: Grid = { width: g.width / 2, height: g.height / 2 };
  const halfKm = cellKm * 2;
  const t = buildTectonics(seed, half, halfKm, type, landFraction);

  stage('relief');
  const h = t.elevation;
  settleSeaLevel(h, landFraction);
  inspect?.({ stage: 'plates', tectonics: t.fields, elevation: h });
  const rising = (done: boolean) => inspect?.({ stage: 'relief', grid: half, elevation: h, done });
  // Lo que sube durante la historia: las montañas activas y, más despacio, el interior.
  const upliftShare = EROSION.upliftShare * atAge(AGE.uplift, worldAge);
  const rise = Float64Array.from(
    t.uplift,
    (u, i) => upliftShare * u + EROSION.reboundShare * Math.max(0, h[i] ?? 0),
  );
  for (let i = 0; i < rise.length; i++) {
    rise[i] = (rise[i] ?? 0) + EROSION.riftShare * (t.rift[i] ?? 0);
  }
  const wet = Float64Array.from({ length: half.height }, (_, y) => rainWeight(half.height, y));
  const sea = oceanMask(half, h, TERRAIN.minSeaKm2 / (halfKm * halfKm));
  const carving = atAge(AGE.carving, worldAge);
  const { delivered, area } = erode(
    seed,
    half,
    halfKm,
    h,
    sea,
    rise,
    wet,
    EROSION.coarse,
    carving,
    () => {
      rising(false);
    },
  );
  relaxSlopes(half, halfKm, h, sea, EROSION.coarseSlopePasses);
  const highland = stream.sub(SUB_DELTA).at(0, 1).range(TERRAIN.highlandMin, TERRAIN.highlandMax);
  settleHighlands(h, highland * atAge(AGE.highland, worldAge));
  growDeltas(seed, half, halfKm, h, sea, delivered);
  rising(true);

  stage('erosion');
  const fine = resample(half, h, g);
  // El detalle no tapa los valles de los ríos grandes: ahí pesa menos.
  const calm = Float64Array.from(area, (km2) => 1 / (1 + Math.sqrt(km2 / TERRAIN.detailCalmKm2)));
  addDetail(seed, g, cellKm, fine, resample(half, calm, g));
  const fineRise = resample(half, rise, g);
  const fineWet = Float64Array.from({ length: g.height }, (_, y) => rainWeight(g.height, y));
  const seaCells = TERRAIN.minSeaKm2 / (cellKm * cellKm);
  const fineSea = oceanMask(g, fine, seaCells);
  erode(seed, g, cellKm, fine, fineSea, fineRise, fineWet, EROSION.fine, carving, () => {
    inspect?.({ stage: 'erosion', grid: g, elevation: fine, done: false });
  });
  scourGlacialLakes(seed, g, cellKm, fine);
  settleSeaLevel(fine, landFraction);
  const ocean = oceanMask(g, fine, seaCells);
  relaxSlopes(g, cellKm, fine, ocean, EROSION.fineSlopePasses);
  const elevation = Float32Array.from(fine, softCap);
  sinkIslets(g, elevation, ocean);
  inspect?.({ stage: 'erosion', grid: g, elevation, done: true });
  const byte = (f: Float32Array) =>
    Uint8Array.from(resample(half, f, g), (v) => Math.round(255 * math.clamp01(v)));
  return {
    elevation,
    ocean,
    volcanism: byte(t.volcanism),
    seismicity: byte(t.seismicity),
    geology: { orogen: byte(t.orogen), oldOrogen: byte(t.oldOrogen), basin: byte(t.basin) },
  };
}

/** Lluvia relativa por latitud (ratio): en los subtrópicos secos los ríos cavan menos. */
function rainWeight(height: number, y: number): number {
  const lat = Math.abs(((y + 0.5) / height) * 2 - 1) * 90;
  const q = (lat - TERRAIN.dryLatitude) / TERRAIN.dryWidth;
  return 1 - TERRAIN.dryDrop * math.exp(-q * q);
}

/** Corre el terreno para que la fracción de tierra sea la pedida. */
export function settleSeaLevel(h: Float64Array, landFraction: number): void {
  const level = thresholdFor(h, landFraction, TERRAIN.levelBins);
  for (let i = 0; i < h.length; i++) h[i] = (h[i] ?? 0) - level;
}

/** Océano: celdas bajo el nivel del mar en cuerpos de al menos `minCells` celdas (con wrap). */
export function oceanMask(g: Grid, h: ArrayLike<number>, minCells: number): Uint8Array {
  const { width, height } = g;
  const n = width * height;
  const mask = new Uint8Array(n);
  const stack = new Int32Array(n);
  const body = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (mask[start] || (h[start] ?? 0) >= 0) continue;
    let top = 0;
    let size = 0;
    stack[top++] = start;
    mask[start] = 1;
    while (top > 0) {
      const i = stack[--top] ?? 0;
      body[size++] = i;
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k += 2) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        if (mask[j] || (h[j] ?? 0) >= 0) continue;
        mask[j] = 1;
        stack[top++] = j;
      }
    }
    // 2 = visto y descartado: evita volver a recorrerlo.
    if (size < minCells) for (let p = 0; p < size; p++) mask[body[p] ?? 0] = 2;
  }
  for (let i = 0; i < n; i++) if (mask[i] === 2) mask[i] = 0;
  return mask;
}

/** Tope suave (m): por encima de `softCapFromM` cada metro cuenta menos, hasta `softCapM`. */
export function softCap(h: number): number {
  const over = h - TERRAIN.softCapFromM;
  if (over <= 0) return h;
  const room = TERRAIN.softCapM - TERRAIN.softCapFromM;
  return TERRAIN.softCapFromM + (room * over) / (room + over);
}

/**
 * Lleva la tierra alta a la parte pedida (fraction de la tierra) estirando las alturas desde
 * `stretchFromM`: la altura de un mundo no depende de la suerte de la semilla. Es monótono, así que
 * no cambia hacia dónde escurre el agua.
 */
function settleHighlands(h: Float64Array, share: number): void {
  const T = TERRAIN;
  const highShare = (scale: number) => {
    const limit = T.stretchFromM + (T.highlandM - T.stretchFromM) / scale;
    let land = 0;
    let high = 0;
    for (const v of h) {
      if (v < 0) continue;
      land++;
      if (v > limit) high++;
    }
    return high / Math.max(1, land);
  };
  let lo: number = T.stretchMin;
  let hi: number = T.stretchMax;
  for (let k = 0; k < T.stretchSteps; k++) {
    const mid = (lo + hi) / 2;
    if (highShare(mid) < share) lo = mid;
    else hi = mid;
  }
  const scale = (lo + hi) / 2;
  for (let i = 0; i < h.length; i++) {
    const over = (h[i] ?? 0) - T.stretchFromM;
    if (over > 0) h[i] = softCap(T.stretchFromM + over * scale);
  }
}

/** Deltas: parte del sedimento de cada río grande rellena el mar frente a su desembocadura. */
function growDeltas(
  seed: number,
  g: Grid,
  cellKm: number,
  h: Float64Array,
  ocean: Uint8Array,
  delivered: Float64Array,
): void {
  const T = TERRAIN;
  const { width, height } = g;
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenErosion).sub(SUB_DELTA);
  const cellKm2 = cellKm * cellKm;
  const seen = new Uint8Array(h.length);
  const heap = new MinHeap();
  for (let mouth = 0; mouth < h.length; mouth++) {
    let volume = (delivered[mouth] ?? 0) * T.deltaShare;
    if (volume < T.deltaMinKm3) continue;
    const touched: number[] = [];
    heap.push(mouth, 0);
    seen[mouth] = 1;
    touched.push(mouth);
    while (heap.size > 0 && volume > 0) {
      const km = heap.peekKey();
      const i = heap.pop();
      if (km > T.deltaMaxKm) continue;
      if (ocean[i]) {
        // Llanura que baja mar adentro: cerca de la boca asoma, lejos queda bajo el agua.
        const top = T.deltaTopM - T.deltaSlopeMPerKm * km;
        const room = top - (h[i] ?? 0);
        if (room > 0) {
          const fill = Math.min(room, (volume * 1000) / cellKm2);
          h[i] = (h[i] ?? 0) + fill;
          volume -= (fill * cellKm2) / 1000;
        }
      }
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        if (seen[j] || !ocean[j]) continue;
        seen[j] = 1;
        touched.push(j);
        // El azar en el paso da lóbulos en vez de un semicírculo.
        heap.push(j, km + (D8_LENGTH[k] ?? 1) * cellKm * stream.at(j, 0).range(0.5, 1.8));
      }
    }
    while (heap.size > 0) heap.pop();
    for (const i of touched) seen[i] = 0;
  }
  for (let i = 0; i < h.length; i++) if (ocean[i] && (h[i] ?? 0) >= 0) ocean[i] = 0;
}

/** Colinas y valles que la media resolución no ve: más marcados cuanto más alto el terreno. */
function addDetail(
  seed: number,
  g: Grid,
  cellKm: number,
  h: Float64Array,
  calm: Float64Array,
): void {
  const T = TERRAIN;
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenErosion).sub(SUB_DETAIL);
  const perm = createPerm(stream.at(0, 0));
  const noise = fbmField(perm, g, T.detailWavelengthKm / cellKm, T.detailOctaves, T.detailGain);
  for (let i = 0; i < h.length; i++) {
    const v = h[i] ?? 0;
    const amp = T.detailM + T.detailSlope * math.clamp(v, 0, T.detailMaxM);
    h[i] = v + amp * (calm[i] ?? 1) * (noise[i] ?? 0);
  }
}

/** Cubetas que dejó el hielo en las tierras bajas de latitudes altas (Escandinavia, Canadá). */
function scourGlacialLakes(seed: number, g: Grid, cellKm: number, h: Float64Array): void {
  const T = TERRAIN;
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenErosion).sub(SUB_GLACIAL);
  const perm = createPerm(stream.at(0, 0));
  const { width, height } = g;
  const from = Math.max(0, Math.floor(((90 - T.glacialFromLat) / 180) * height));
  const noise = ridgedField(perm, g, T.glacialWavelengthKm / cellKm, 3, 0.5, [
    [0, from],
    [height - from, height],
  ]);
  for (let y = 0; y < height; y++) {
    const lat = Math.abs(((y + 0.5) / height) * 2 - 1) * 90;
    const ice = math.smoothstep(T.glacialFromLat, T.glacialFullLat, lat);
    if (ice === 0) continue;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const v = h[i] ?? 0;
      if (v < T.glacialMinM || v > T.glacialMaxM) continue;
      const dig = Math.max(0, T.glacialThreshold - (noise[i] ?? 1)) / T.glacialThreshold;
      h[i] = v - ice * dig * T.glacialDepthM;
    }
  }
}

/** Hunde las masas de tierra (8-conexas, con wrap) de menos de `minLandmassCells` celdas. */
export function sinkIslets(g: Grid, elevation: Float32Array, ocean: Uint8Array): void {
  const { width, height } = g;
  const seen = new Uint8Array(ocean.length);
  const stack: number[] = [];
  const component: number[] = [];
  for (let start = 0; start < ocean.length; start++) {
    if (seen[start] || ocean[start]) continue;
    seen[start] = 1;
    stack.push(start);
    component.length = 0;
    while (stack.length > 0) {
      const i = stack.pop() ?? 0;
      component.push(i);
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        if (seen[j] || ocean[j]) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    if (component.length >= TERRAIN.minLandmassCells) continue;
    for (const i of component) {
      elevation[i] = TERRAIN.sunkenDepthM;
      ocean[i] = 1;
    }
  }
}
