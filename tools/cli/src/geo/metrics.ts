// Métricas de salud geográfica (P3.0/P3.14): qué tan creíble es un mundo, medido sobre el ráster y
// el grafo. Son funciones puras de `WorldStatic` y de los campos de tectónica.
import { Biomes, Resources } from '@ws/content';
import {
  D8_DX,
  D8_DY,
  isLake,
  neighborsOf,
  NO_DIR,
  speciesIn,
  type TectonicFields,
  Water,
  type WorldStatic,
} from '@ws/worldgen';

/** Umbrales de medición (los de aprobación están en `checks.ts`). */
export const GEO = {
  /** Tierra alta: lo que se cuenta como cordillera (m). */
  highlandM: 2000,
  /** Distancia a un borde convergente hasta la que una cordillera le pertenece (km). */
  orogenKm: 700,
  /** Banda de los desiertos cálidos (grados). */
  desertBand: [15, 35],
  /** Bandas para comparar la lluvia: ecuador y subtrópico (grados). */
  equatorialTo: 10,
  subtropics: [20, 35],
  /** Río grande (m3_per_s) y largo de un tramo que se ve recto (celdas del mundo mediano). */
  bigRiverFlow: 1000,
  straightCells: 10,
  /** Una costa "copia" el borde de la placa si está a menos de esto (km). */
  coastOnBoundaryKm: 60,
  /** Ancho del mundo en que se expresa `straightCells`. */
  referenceWidth: 2048,
} as const;

export interface GeoMetrics {
  /** Clave de `MapTypes`: algún criterio depende del tipo de mapa (D87). */
  readonly mapType: string;
  /** Tierra y lagos sobre el total, y su desvío relativo del parámetro (fraction). */
  readonly landShare: number;
  readonly landError: number;
  /** Tierra por encima de `highlandM` (fraction) y altura mediana (m). */
  readonly highland: number;
  readonly medianElevationM: number;
  /** Tierra alta que pertenece a un borde convergente (fraction; null si no hay). */
  readonly convergentRanges: number | null;
  /** Costa a menos de `coastOnBoundaryKm` de un borde de placa (fraction). */
  readonly coastOnBoundary: number;
  /** Desierto cálido dentro de la banda (fraction) y latitud con más desierto (grados). */
  readonly desertInBand: number | null;
  readonly desertPeakLat: number | null;
  readonly desertShare: number;
  /** Lluvia media en tierra ecuatorial / subtropical (ratio). */
  readonly wetRatio: number | null;
  /** Tramos que suben y celdas cuyo desagüe no llega a mar ni a lago (count). */
  readonly riverClimbs: number;
  readonly riverDeadEnds: number;
  /** Largo de ríos grandes en tramos rectos (fraction) y el tramo más largo (km). */
  readonly straightRivers: number;
  readonly longestStraightKm: number;
  /** Tierra que comparte el bioma más común de su fila (fraction): mide las franjas. */
  readonly rowBiome: number;
  readonly lakes: number;
  readonly lakeShare: number;
  readonly provinces: number;
  /** Provincias que el mar cubre durante la historia (count). */
  readonly floodlands: number;
  /** Área de las provincias (km2): percentiles 5, 50 y 95, y máximo. */
  readonly provinceKm2: readonly [number, number, number, number];
  readonly maxDegree: number;
  /** Provincias sin ningún vecino (count). */
  readonly isolated: number;
  /** Celdas de río grande que tocan otra provincia (fraction) y lo mismo para toda la tierra. */
  readonly riverBorder: number;
  readonly anyBorder: number;
  /** Fertilidad media de las provincias, pesada por su tierra cultivable (fraction). */
  readonly fertility: number;
  /** Provincias con hierro y con estaño (fraction), y minerales distintos en el mundo (count). */
  readonly ironShare: number;
  readonly tinShare: number;
  readonly minerals: number;
  /** Especies silvestres distintas (count) y provincias sin ninguna (fraction). */
  readonly species: number;
  readonly barrenShare: number;
}

/** Celda aguas abajo, o −1 si no tiene desagüe. */
export function downstream(w: WorldStatic, i: number): number {
  const { width, height, flowDir } = w.raster;
  const k = flowDir[i] ?? NO_DIR;
  if (k === NO_DIR) return -1;
  const x = i % width;
  const y = (i - x) / width + (D8_DY[k] ?? 0);
  return y < 0 || y >= height ? -1 : y * width + ((x + (D8_DX[k] ?? 0) + width) % width);
}

export function percentile(sorted: ArrayLike<number>, p: number): number {
  return sorted[Math.floor(p * (sorted.length - 1))] ?? 0;
}

function relief(w: WorldStatic, t: TectonicFields) {
  const { width, height, elevation, water } = w.raster;
  const heights: number[] = [];
  let high = 0;
  let highConvergent = 0;
  let coast = 0;
  let coastOnBoundary = 0;
  let dry = 0;
  for (let i = 0; i < elevation.length; i++) {
    if (water[i] === Water.ocean) continue;
    dry++;
    const h = elevation[i] ?? 0;
    if (water[i] === Water.land) heights.push(h);
    if (h > GEO.highlandM) {
      high++;
      if ((t.convergence[i] ?? 0) > 0 && (t.boundaryKm[i] ?? 0) <= GEO.orogenKm) highConvergent++;
    }
    const x = i % width;
    const y = (i - x) / width;
    for (let k = 0; k < 8; k += 2) {
      const ny = y + (D8_DY[k] ?? 0);
      if (ny < 0 || ny >= height) continue;
      if (water[ny * width + ((x + (D8_DX[k] ?? 0) + width) % width)] !== Water.ocean) continue;
      coast++;
      if ((t.boundaryKm[i] ?? 0) <= GEO.coastOnBoundaryKm) coastOnBoundary++;
      break;
    }
  }
  heights.sort((a, b) => a - b);
  return {
    landShare: dry / elevation.length,
    landError: Math.abs(dry / elevation.length / w.params.landFraction - 1),
    highland: high / Math.max(1, dry),
    medianElevationM: percentile(heights, 0.5),
    convergentRanges: high === 0 ? null : highConvergent / high,
    coastOnBoundary: coastOnBoundary / Math.max(1, coast),
  };
}

/** El desierto frío (interior o de altura) no cuenta para la banda subtropical. */
const HOT_DESERT = Biomes.indexOf('hotDesert');
/** Caudal de un río que hace frontera (m3_per_s; `HYDROLOGY.borderRiverFlow` del motor). */
const BORDER_RIVER_FLOW = 300;

function climate(w: WorldStatic) {
  const { width, height, water, biome, precipitation } = w.raster;
  let land = 0;
  let desert = 0;
  let desertInBand = 0;
  let modal = 0;
  let wet = 0;
  let wetCells = 0;
  let dry = 0;
  let dryCells = 0;
  /** Desierto por franja de 5° de latitud absoluta. */
  const byLat = new Float64Array(18);
  const counts = new Uint32Array(256);
  for (let y = 0; y < height; y++) {
    const lat = Math.abs(90 - ((y + 0.5) * 180) / height);
    counts.fill(0);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (water[i] !== Water.land) continue;
      land++;
      const b = biome[i] ?? 0;
      counts[b] = (counts[b] ?? 0) + 1;
      if (b === HOT_DESERT) {
        desert++;
        if (lat >= GEO.desertBand[0] && lat <= GEO.desertBand[1]) desertInBand++;
        const s = Math.min(17, Math.floor(lat / 5));
        byLat[s] = (byLat[s] ?? 0) + 1;
      }
      if (lat < GEO.equatorialTo) {
        wet += precipitation[i] ?? 0;
        wetCells++;
      } else if (lat >= GEO.subtropics[0] && lat < GEO.subtropics[1]) {
        dry += precipitation[i] ?? 0;
        dryCells++;
      }
    }
    modal += counts.reduce((a, b) => Math.max(a, b), 0);
  }
  let peak = 0;
  for (let s = 1; s < byLat.length; s++) if ((byLat[s] ?? 0) > (byLat[peak] ?? 0)) peak = s;
  return {
    desertInBand: desert === 0 ? null : desertInBand / desert,
    desertPeakLat: desert === 0 ? null : peak * 5 + 2.5,
    desertShare: desert / Math.max(1, land),
    wetRatio: wetCells === 0 || dryCells === 0 ? null : wet / wetCells / (dry / dryCells),
    rowBiome: modal / Math.max(1, land),
  };
}

function rivers(w: WorldStatic) {
  const { width, elevation, water, flow, flowDir, cellKm } = w.raster;
  const n = elevation.length;
  let climbs = 0;
  let deadEnds = 0;
  /** 1 si la celda continúa el rumbo de un río grande que le llega. */
  const continues = new Uint8Array(n);
  const big = (i: number) =>
    i >= 0 && water[i] === Water.land && (flow[i] ?? 0) >= GEO.bigRiverFlow;
  let cells = 0;
  for (let i = 0; i < n; i++) {
    if (water[i] !== Water.land) continue;
    const j = downstream(w, i);
    if (j < 0) {
      deadEnds++;
      continue;
    }
    if (water[j] !== Water.ocean && (elevation[j] ?? 0) > (elevation[i] ?? 0)) climbs++;
    if (!big(i)) continue;
    cells++;
    if (big(j) && flowDir[j] === flowDir[i]) continues[j] = 1;
  }
  const minRun = Math.max(3, Math.round((GEO.straightCells * width) / GEO.referenceWidth));
  let straight = 0;
  let longest = 0;
  for (let i = 0; i < n; i++) {
    if (!big(i) || continues[i]) continue;
    let c = i;
    let run = 1;
    for (;;) {
      const j = downstream(w, c);
      if (!big(j) || flowDir[j] !== flowDir[c]) break;
      c = j;
      run++;
    }
    const km = run * cellKm * ((flowDir[i] ?? 0) % 2 === 1 ? Math.SQRT2 : 1);
    if (km > longest) longest = km;
    if (run >= minRun) straight += run;
  }
  return {
    riverClimbs: climbs,
    riverDeadEnds: deadEnds,
    straightRivers: straight / Math.max(1, cells),
    longestStraightKm: longest,
  };
}

function lakes(w: WorldStatic) {
  const { width, height, water } = w.raster;
  const seen = new Uint8Array(water.length);
  let bodies = 0;
  let cells = 0;
  let land = 0;
  const stack: number[] = [];
  for (let start = 0; start < water.length; start++) {
    if (water[start] === Water.land) land++;
    if (!isLake(water[start]) || seen[start]) continue;
    bodies++;
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const i = stack.pop() ?? 0;
      cells++;
      const x = i % width;
      const y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= height) continue;
        const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
        if (seen[j] || !isLake(water[j])) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
  }
  return { lakes: bodies, lakeShare: cells / Math.max(1, cells + land) };
}

/** Provincias que el mar nunca cubre: la geografía se mide con la costa de hoy. */
function permanentProvinces(w: WorldStatic): readonly number[] {
  const out: number[] = [];
  for (let p = 1; p <= w.provinces.count; p++) if (w.provinces.floodYear[p] === 0) out.push(p);
  return out;
}

function provinces(w: WorldStatic) {
  const permanent = permanentProvinces(w);
  const areas = permanent.map((p) => w.provinces.area[p] ?? 0).sort((a, b) => a - b);
  let maxDegree = 0;
  let isolated = 0;
  for (const p of permanent) {
    const degree = neighborsOf(w.graph, p).filter((q) => w.provinces.floodYear[q] === 0).length;
    if (degree > maxDegree) maxDegree = degree;
    if (degree === 0) isolated++;
  }
  return {
    provinces: permanent.length,
    floodlands: w.provinces.count - permanent.length,
    provinceKm2: [
      percentile(areas, 0.05),
      percentile(areas, 0.5),
      percentile(areas, 0.95),
      percentile(areas, 1),
    ] as const,
    maxDegree,
    isolated,
  };
}

/** Cuánto coinciden las fronteras con los ríos grandes, contra una celda de tierra cualquiera. */
function borders(w: WorldStatic) {
  const { width, height, province, water, flow } = w.raster;
  let land = 0;
  let onBorder = 0;
  let river = 0;
  let riverOnBorder = 0;
  for (let i = 0; i < province.length; i++) {
    const own = province[i] ?? 0;
    if (own === 0 || water[i] !== Water.land) continue;
    const x = i % width;
    const y = (i - x) / width;
    let touches = 0;
    for (let k = 0; k < 8 && touches === 0; k++) {
      const ny = y + (D8_DY[k] ?? 0);
      if (ny < 0 || ny >= height) continue;
      const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
      if (water[j] === Water.land && province[j] !== own) touches = 1;
    }
    land++;
    onBorder += touches;
    if ((flow[i] ?? 0) < BORDER_RIVER_FLOW) continue;
    river++;
    riverOnBorder += touches;
  }
  return {
    riverBorder: riverOnBorder / Math.max(1, river),
    anyBorder: onBorder / Math.max(1, land),
  };
}

/** Lo que ofrece la tierra: suelo, minerales y especies. */
function riches(w: WorldStatic) {
  const { area, arableFraction, fertility, wildSpecies } = w.provinces;
  const permanent = permanentProvinces(w);
  let farmland = 0;
  let fertile = 0;
  let all = 0;
  let barren = 0;
  for (const p of permanent) {
    const km2 = (area[p] ?? 0) * (arableFraction[p] ?? 0);
    farmland += km2;
    fertile += km2 * (fertility[p] ?? 0);
    all |= wildSpecies[p] ?? 0;
    if (wildSpecies[p] === 0) barren++;
  }
  const { deposits } = w;
  const withResource = (key: string) => {
    const resource = Resources.indexOf(key);
    const found = new Set<number>();
    for (let k = 1; k <= deposits.count; k++) {
      if (deposits.resource[k] === resource) found.add(deposits.province[k] ?? 0);
    }
    return found.size / permanent.length;
  };
  return {
    fertility: fertile / Math.max(1, farmland),
    ironShare: withResource('iron'),
    tinShare: withResource('tin'),
    minerals: new Set(deposits.resource.subarray(1)).size,
    species: speciesIn(all >>> 0).length,
    barrenShare: barren / permanent.length,
  };
}

/** La tectónica se calcula en una grilla más gruesa: la lleva a la del mundo (celda más cercana). */
export function onRaster(t: TectonicFields, width: number, height: number): TectonicFields {
  if (t.grid.width === width) return t;
  const n = width * height;
  const plate = new Uint8Array(n);
  const boundaryKm = new Float32Array(n);
  const convergence = new Float32Array(n);
  const s = t.grid.width / width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const j = Math.floor(y * s) * t.grid.width + Math.floor(x * s);
      plate[i] = t.plate[j] ?? 0;
      boundaryKm[i] = t.boundaryKm[j] ?? 0;
      convergence[i] = t.convergence[j] ?? 0;
    }
  }
  return { grid: { width, height }, plate, boundaryKm, convergence };
}

/** `t` tiene que estar en la grilla del mundo (`onRaster`). */
export function measureWorld(w: WorldStatic, t: TectonicFields): GeoMetrics {
  const { mapType } = w.params;
  return {
    mapType,
    ...relief(w, t),
    ...climate(w),
    ...rivers(w),
    ...lakes(w),
    ...provinces(w),
    ...borders(w),
    ...riches(w),
  };
}
