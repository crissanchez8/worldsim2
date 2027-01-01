// Provincias v2 (P3.10): más chicas donde la tierra admite más gente, con fronteras que tienden a
// crestas y ríos grandes, y las islas chicas agrupadas. Después, los datos estáticos de cada
// provincia (`ProvinceStatic`).
import { Biomes, Soils } from '@ws/content';
import { math } from '@ws/core';
import { slopeAt } from './biomes';
import { HYDROLOGY, PROVINCES, REFERENCE_WIDTH } from './config';
import { gaussianBlur, resample } from './field';
import { Water } from './hydrology';
import { groupIslands } from './islands';
import { D8_LENGTH, type Grid, latitudeOf, neighbor, NO_DIR, wrapDx } from './raster';
import { assignRegions, mergeSmallRegions, placeSeeds } from './regions';
import type { ProvinceStatic } from './world-static';

/** Sub-stream de `worldgenProvinces` (no reasignar; 2 y 5 = zonas marítimas, 3 y 4 = lugares). */
const SUB_PROVINCE_SEEDS = 1;

export interface ProvinceInputs {
  readonly elevation: Float32Array;
  readonly water: Uint8Array;
  readonly biome: Uint8Array;
  readonly flow: Float32Array;
  readonly flowDir: Uint8Array;
  /** Celda de tierra más cercana (`nearestShore`). */
  readonly shore: Int32Array;
  /** 1 = río navegable. */
  readonly navigable: Uint8Array;
  readonly habitability: Float32Array;
  /** score [0, 255]. */
  readonly vegetation: Uint8Array;
  /** Índice de `Soils`. */
  readonly soil: Uint8Array;
  /** score [0, 255]. */
  readonly fertility: Uint8Array;
  /** fraction. */
  readonly arable: Float32Array;
  readonly temperature: Float32Array;
  readonly precipitation: Float32Array;
}

/** Lo que cambia en las provincias que el mar va a cubrir (P3.9). */
export interface FloodedLand {
  /** 1 = plataforma en seco al empezar. */
  readonly exposed: Uint8Array;
  /** Altura (m) desde la que cada provincia sigue en seco hasta su año; −Infinity = siempre. */
  readonly dryAboveM: Float32Array;
}

/** Superficie de una provincia según cuánta gente admite, relativa a la más poblada (ratio ≥ 1). */
export function sizeFactor(habitability: number): number {
  const density = math.clamp01(habitability / PROVINCES.crowdedHabitability);
  return 1 / math.lerp(PROVINCES.emptyDensity, 1, density);
}

/** Media de `field` en la tierra alrededor de cada celda (desvío en celdas), a media resolución. */
function landMean(g: Grid, field: Float32Array, land: Uint8Array, sigma: number) {
  const half = { width: g.width >> 1, height: g.height >> 1 };
  const reduce = (value: (i: number) => number) => {
    const full = new Float32Array(field.length);
    for (let i = 0; i < full.length; i++) if (land[i]) full[i] = value(i);
    const small = resample(g, full, half);
    gaussianBlur(half, small, sigma / 2);
    return resample(half, small, g);
  };
  const sum = reduce((i) => field[i] ?? 0);
  const weight = reduce(() => 1);
  for (let i = 0; i < sum.length; i++) sum[i] = land[i] ? (sum[i] ?? 0) / (weight[i] ?? 1) : 0;
  return sum;
}

/** ¿El agua de la celda `a` va a la `b`, o al revés? Así se ve un río entre dos celdas en diagonal. */
function linked(g: Grid, flowDir: Uint8Array, a: number, b: number): boolean {
  const da = flowDir[a] ?? NO_DIR;
  const db = flowDir[b] ?? NO_DIR;
  return (da !== NO_DIR && neighbor(g, a, da) === b) || (db !== NO_DIR && neighbor(g, b, db) === a);
}

/** Provincia de cada celda (0 = agua) y cantidad de provincias. */
export function assignProvinces(
  seed: number,
  g: Grid,
  target: number,
  cellKm: number,
  input: ProvinceInputs,
): { readonly province: Uint16Array; readonly count: number } {
  const n = g.width * g.height;
  const { elevation, flow, flowDir, biome, habitability } = input;
  const passable = new Uint8Array(n);
  let landCells = 0;
  for (let i = 0; i < n; i++) {
    if (input.water[i] === Water.land) {
      passable[i] = 1;
      landCells++;
    }
  }
  // Una cresta es lo que sobresale de sus alrededores: pasarla cuesta como un rodeo, y ahí no se
  // siembra (una semilla en la cima bajaría por las dos laderas). Tampoco sobre un río grande: suma
  // unos 3 puntos a lo que las fronteras lo siguen.
  const level = landMean(g, elevation, passable, PROVINCES.ridgeWidthKm / cellKm);
  const ridgeKm = new Float32Array(n);
  const terrain = new Float32Array(n);
  const quality = new Float32Array(n);
  const bigRiver = new Uint8Array(n);
  const candidates = new Int32Array(landCells);
  let at = 0;
  for (let i = 0; i < n; i++) {
    if (!passable[i]) continue;
    candidates[at++] = i;
    const above = Math.max(0, (elevation[i] ?? 0) - (level[i] ?? 0));
    ridgeKm[i] = above * PROVINCES.ridgeKmPerM;
    terrain[i] = (Biomes.rows[biome[i] ?? 0]?.moveCost ?? 1) * (cellKm / 2);
    bigRiver[i] = (flow[i] ?? 0) >= HYDROLOGY.borderRiverFlow ? 1 : 0;
    quality[i] = above < PROVINCES.ridgeSeedMaxM && !bigRiver[i] ? (habitability[i] ?? 0) : 0;
  }
  const settled = landMean(g, habitability, passable, PROVINCES.surroundingsKm / cellKm);
  const seeds = placeSeeds(g, {
    target,
    candidates,
    size: (c) => sizeFactor(settled[c] ?? 0),
    quality,
    seed,
    sub: SUB_PROVINCE_SEEDS,
  });

  const cost = (from: number, to: number, k: number) => {
    let km =
      (D8_LENGTH[k] ?? 1) * ((terrain[from] ?? 0) + (terrain[to] ?? 0)) +
      Math.max(0, (ridgeKm[to] ?? 0) - (ridgeKm[from] ?? 0));
    if (bigRiver[to]) {
      if (!bigRiver[from]) km += PROVINCES.riverKm;
    } else if (k % 2 === 1 && !bigRiver[from]) {
      // Paso en diagonal: el río puede pasar entre las otras dos celdas del cuadrado.
      const p = neighbor(g, from, (k + 7) % 8);
      const q = neighbor(g, from, (k + 1) % 8);
      if (bigRiver[p] && bigRiver[q] && linked(g, flowDir, p, q)) km += PROVINCES.riverKm;
    }
    return km;
  };
  const province = new Uint16Array(n);
  const grown = assignRegions(g, seeds, province, passable, cost, habitability);
  const minCells = Math.ceil(PROVINCES.minProvinceAreaKm2 / (cellKm * cellKm));
  const merged = mergeSmallRegions(g, province, grown, minCells);
  const minIslandKm2 = ((landCells * cellKm * cellKm) / target) * PROVINCES.minIslandShare;
  return {
    province,
    count: groupIslands(g, cellKm, province, input.shore, merged, minIslandKm2),
  };
}

/** Peso de una celda sin cultivo en la fertilidad de su provincia (fraction): evita dividir por 0. */
const MIN_FERTILE_WEIGHT = 0.01;

/** Clase con más celdas en la provincia `p` (empate: la primera). */
function mostCommon(cells: Uint32Array, p: number, kinds: number): number {
  let best = 0;
  for (let k = 1; k < kinds; k++) {
    if ((cells[p * kinds + k] ?? 0) > (cells[p * kinds + best] ?? 0)) best = k;
  }
  return best;
}

/** Datos estáticos por provincia (SoA, índice = id; el 0 no se usa). */
export function provinceStatics(
  g: Grid,
  cellKm: number,
  province: Uint16Array,
  count: number,
  input: ProvinceInputs,
  { exposed, dryAboveM }: FloodedLand,
): Omit<ProvinceStatic, 'wildSpecies' | 'name' | 'river' | 'floodYear'> & {
  readonly moveCost: Float32Array;
} {
  const { width, height } = g;
  const n = width * height;
  const cells = new Uint32Array(count + 1);
  const anchorX = new Int32Array(count + 1).fill(-1);
  const sumDx = new Float64Array(count + 1);
  const sumY = new Float64Array(count + 1);
  const sumHab = new Float64Array(count + 1);
  const sumArable = new Float64Array(count + 1);
  const sumFertile = new Float64Array(count + 1);
  const sumStone = new Float64Array(count + 1);
  const sumClay = new Float64Array(count + 1);
  const sumTrees = new Float64Array(count + 1);
  const sumSlope = new Float64Array(count + 1);
  const sumElev = new Float64Array(count + 1);
  const sumTemp = new Float64Array(count + 1);
  const sumPrecip = new Float64Array(count + 1);
  const sumMove = new Float64Array(count + 1);
  const maxRiverFlow = new Float32Array(count + 1);
  const navigableRiver = new Uint8Array(count + 1);
  const coastal = new Uint8Array(count + 1);
  const biomes = Biomes.rows.length;
  const biomeCells = new Uint32Array((count + 1) * biomes);
  const soils = Soils.rows.length;
  const soilCells = new Uint32Array((count + 1) * soils);

  // Para una provincia inundable, el mar es el de entonces.
  const ocean = (i: number, j: number) =>
    j >= 0 && input.water[j] === Water.ocean && !(exposed[i] && exposed[j]);
  for (let i = 0; i < n; i++) {
    const p = province[i] ?? 0;
    if (p === 0) continue;
    const x = i % width;
    const y = (i - x) / width;
    cells[p] = (cells[p] ?? 0) + 1;
    if ((anchorX[p] ?? -1) < 0) anchorX[p] = x;
    sumDx[p] = (sumDx[p] ?? 0) + wrapDx(width, anchorX[p] ?? 0, x);
    sumY[p] = (sumY[p] ?? 0) + y;
    const slope = slopeAt(g, input.elevation, i);
    const b = input.biome[i] ?? 0;
    const row = Biomes.rows[b];
    sumHab[p] = (sumHab[p] ?? 0) + (input.habitability[i] ?? 0);
    const arable = input.arable[i] ?? 0;
    sumArable[p] = (sumArable[p] ?? 0) + arable;
    // Pesa la tierra que se cultiva: un valle fértil en el desierto vale por su valle.
    sumFertile[p] =
      (sumFertile[p] ?? 0) + (arable + MIN_FERTILE_WEIGHT) * ((input.fertility[i] ?? 0) / 255);
    const ground = Soils.rows[input.soil[i] ?? 0];
    const bare = math.smoothstep(0, PROVINCES.stoneSlope, slope / cellKm);
    sumStone[p] = (sumStone[p] ?? 0) + Math.max(ground?.stone ?? 0, bare);
    sumClay[p] = (sumClay[p] ?? 0) + (ground?.clay ?? 0) * (1 - bare);
    sumTrees[p] = (sumTrees[p] ?? 0) + (row?.trees ?? 0) * ((input.vegetation[i] ?? 0) / 255);
    const s = p * soils + (input.soil[i] ?? 0);
    soilCells[s] = (soilCells[s] ?? 0) + 1;
    sumSlope[p] = (sumSlope[p] ?? 0) + slope;
    sumElev[p] = (sumElev[p] ?? 0) + (input.elevation[i] ?? 0);
    sumTemp[p] = (sumTemp[p] ?? 0) + (input.temperature[i] ?? 0);
    sumPrecip[p] = (sumPrecip[p] ?? 0) + (input.precipitation[i] ?? 0);
    sumMove[p] = (sumMove[p] ?? 0) + (row?.moveCost ?? 1);
    biomeCells[p * biomes + b] = (biomeCells[p * biomes + b] ?? 0) + 1;
    if ((input.flow[i] ?? 0) > (maxRiverFlow[p] ?? 0)) maxRiverFlow[p] = input.flow[i] ?? 0;
    if (input.navigable[i]) navigableRiver[p] = 1;
    if (!coastal[p]) {
      if (
        ocean(i, y * width + ((x + 1) % width)) ||
        ocean(i, y * width + ((x + width - 1) % width)) ||
        ocean(i, y > 0 ? i - width : -1) ||
        ocean(i, y + 1 < height ? i + width : -1)
      ) {
        coastal[p] = 1;
      }
    }
  }

  const cellArea = cellKm * cellKm;
  const ruggedScale = (PROVINCES.ruggednessScaleM * width) / REFERENCE_WIDTH;
  const out = {
    count,
    area: new Float64Array(count + 1),
    habitability: new Float32Array(count + 1),
    coastal,
    arableFraction: new Float32Array(count + 1),
    ruggedness: new Float32Array(count + 1),
    meanElevation: new Float32Array(count + 1),
    meanTemperature: new Float32Array(count + 1),
    meanPrecipitation: new Float32Array(count + 1),
    dominantBiome: new Uint8Array(count + 1),
    soil: new Uint8Array(count + 1),
    fertility: new Float32Array(count + 1),
    stone: new Float32Array(count + 1),
    clay: new Float32Array(count + 1),
    woodland: new Float32Array(count + 1),
    maxRiverFlow,
    navigableRiver,
    centroidX: new Float32Array(count + 1),
    centroidY: new Float32Array(count + 1),
    seatX: new Float32Array(count + 1),
    seatY: new Float32Array(count + 1),
    centroidLat: new Float32Array(count + 1),
    centroidLon: new Float32Array(count + 1),
    moveCost: new Float32Array(count + 1),
  };
  for (let p = 1; p <= count; p++) {
    const c = cells[p] ?? 0;
    if (c === 0) throw new Error(`worldgen: provincia ${p} sin celdas`);
    out.area[p] = c * cellArea;
    out.habitability[p] = (sumHab[p] ?? 0) / c;
    out.arableFraction[p] = (sumArable[p] ?? 0) / c;
    out.fertility[p] = (sumFertile[p] ?? 0) / ((sumArable[p] ?? 0) + c * MIN_FERTILE_WEIGHT);
    out.ruggedness[p] = Math.min(1, (sumSlope[p] ?? 0) / c / ruggedScale);
    out.meanElevation[p] = (sumElev[p] ?? 0) / c;
    out.meanTemperature[p] = (sumTemp[p] ?? 0) / c;
    out.meanPrecipitation[p] = (sumPrecip[p] ?? 0) / c;
    out.moveCost[p] = (sumMove[p] ?? 0) / c;
    out.stone[p] = (sumStone[p] ?? 0) / c;
    out.clay[p] = (sumClay[p] ?? 0) / c;
    out.woodland[p] = (sumTrees[p] ?? 0) / c;
    out.dominantBiome[p] = mostCommon(biomeCells, p, biomes);
    out.soil[p] = mostCommon(soilCells, p, soils);
    const cx = ((((anchorX[p] ?? 0) + (sumDx[p] ?? 0) / c) % width) + width) % width;
    const cy = (sumY[p] ?? 0) / c;
    out.centroidX[p] = cx;
    out.centroidY[p] = cy;
    out.centroidLat[p] = latitudeOf(height, cy);
    out.centroidLon[p] = ((cx + 0.5) / width) * 360 - 180;
  }
  // El asiento: buena tierra y cerca del centro, en radios de la provincia.
  const bestSeat = new Float64Array(count + 1).fill(-Infinity);
  for (let i = 0; i < n; i++) {
    const p = province[i] ?? 0;
    if (p === 0 || (input.elevation[i] ?? 0) < (dryAboveM[p] ?? 0)) continue;
    const x = i % width;
    const y = (i - x) / width;
    const dx = wrapDx(width, out.centroidX[p] ?? 0, x);
    const dy = y - (out.centroidY[p] ?? 0);
    const radius = Math.sqrt((cells[p] ?? 1) / Math.PI);
    const score =
      (input.habitability[i] ?? 0) -
      (PROVINCES.seatCentrality * Math.sqrt(dx * dx + dy * dy)) / radius;
    if (score > (bestSeat[p] ?? 0)) {
      bestSeat[p] = score;
      out.seatX[p] = x;
      out.seatY[p] = y;
    }
  }
  return out;
}
