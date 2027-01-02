// Clima v2 (P3.3, DEVELOPMENT_PLAN §12.3). En una grilla de ≈ 78 km y en tres momentos del año:
// temperatura (latitud, continentalidad, corrientes) → presión → viento en dos dimensiones →
// humedad que el viento junta en el mar y pierde por convergencia, tormentas y montañas. Después
// baja a la resolución del mundo, donde la altura y las laderas ponen el detalle.
// Se valida corriéndolo sobre el relieve real de la Tierra (D78; `ws earth`).
import { math } from '@ws/core';
import { CLIMATE, CLIMATE_SWING } from './config';
import { gaussianBlur, resample, sample } from './field';
import { type Grid, latitudeOf } from './raster';
import {
  currentAnomaly,
  interiorOffset,
  seaLevelTemperature,
  seasonalAmplitude,
} from './temperature';
import { transport, type Wind } from './transport';
import { convergenceOf, windFrom, zonalPressure } from './wind';

export interface ClimateOptions {
  /** Desvíos globales en [−1, 1] (docs/model.md §4.1). */
  readonly temperature?: number;
  readonly rainfall?: number;
}

export interface Climate {
  /** Media anual (celsius). */
  readonly temperature: Float32Array;
  /** Semiamplitud anual (celsius): la estación cálida está a media + amplitud. */
  readonly tempAmplitude: Float32Array;
  /** mm_per_year. */
  readonly precipitation: Float32Array;
  /**
   * Estacionalidad de la lluvia (ratio en [−1, 1]): (verano − invierno) / (verano + invierno).
   * > 0 si llueve en verano (monzón), < 0 si llueve en invierno (mediterráneo).
   */
  readonly precipSeasonality: Float32Array;
}

/** Estado del tiempo en un momento del año, en la grilla del clima. */
export interface SeasonState {
  /** −1: solsticio de diciembre; 0: equinoccio; 1: solsticio de junio. */
  readonly phase: -1 | 0 | 1;
  /** Al nivel del mar (celsius). */
  readonly temperature: Float64Array;
  readonly wind: Wind;
  /** mm por día. */
  readonly rain: Float64Array;
  /** Agua en la columna de aire (mm). */
  readonly water: Float64Array;
}

export interface CoarseClimate {
  readonly grid: Grid;
  readonly cellKm: number;
  /** Tierra de la celda (fraction) y altura media (m). */
  readonly land: Float64Array;
  readonly elevation: Float64Array;
  /** Continentalidad (fraction): 0 aire de mar, 1 aire del interior. */
  readonly interior: Float64Array;
  readonly mean: Float64Array;
  readonly amplitude: Float64Array;
  readonly seasons: readonly SeasonState[];
}

function bump(x: number, center: number, width: number): number {
  const q = (x - center) / width;
  return math.exp(-q * q);
}

/** Agua que cabe en la columna de aire (mm) a una temperatura (celsius). */
export function columnCapacity(temperatureC: number): number {
  return CLIMATE.columnMm * math.exp(CLIMATE.columnPerC * temperatureC);
}

export function coarseClimate(
  g: Grid,
  elevation: Float32Array,
  ocean: Uint8Array,
  cellKm: number,
  options: ClimateOptions = {},
): CoarseClimate {
  const step = Math.max(1, Math.round(g.width / CLIMATE.gridWidth));
  const c: Grid = { width: g.width / step, height: g.height / step };
  const km = cellKm * step;
  const n = c.width * c.height;
  const land = new Float64Array(n);
  const height = new Float64Array(n);
  for (let y = 0; y < g.height; y++) {
    const cy = Math.floor(y / step) * c.width;
    for (let x = 0; x < g.width; x++) {
      const i = y * g.width + x;
      const j = cy + Math.floor(x / step);
      if (ocean[i]) continue;
      land[j] = (land[j] ?? 0) + 1;
      height[j] = (height[j] ?? 0) + Math.max(0, elevation[i] ?? 0);
    }
  }
  const cells = step * step;
  for (let j = 0; j < n; j++) {
    land[j] = (land[j] ?? 0) / cells;
    height[j] = (height[j] ?? 0) / cells;
  }

  // El viento medio (sin continentes) lleva el carácter del mar tierra adentro.
  const interior = interiorAir(c, km, land);
  const currents = currentAnomaly(c, km, land);
  const shift = CLIMATE_SWING.temperatureC * (options.temperature ?? 0);
  const mean = new Float64Array(n);
  const amplitude = new Float64Array(n);
  for (let y = 0; y < c.height; y++) {
    const lat = latitudeOf(c.height, y);
    for (let x = 0; x < c.width; x++) {
      const j = y * c.width + x;
      const inside = interior[j] ?? 0;
      mean[j] = seaLevelTemperature(lat) + shift + interiorOffset(lat, inside) + (currents[j] ?? 0);
      amplitude[j] = seasonalAmplitude(lat, inside);
    }
  }
  const phases = [-1, 0, 1] as const;
  const seasons = phases.map((phase) =>
    season(c, km, phase, { land, height, mean, amplitude, currents }),
  );
  return { grid: c, cellKm: km, land, elevation: height, interior, mean, amplitude, seasons };
}

/** Continentalidad: el aire tarda días en olvidar el mar, y menos en volver a tomarlo. */
function interiorAir(g: Grid, cellKm: number, land: Float64Array) {
  const n = g.width * g.height;
  const eddy = stormTrack(g, 0).eddy.map((e) => e * CLIMATE.heatEddyShare);
  const pressure = new Float64Array(n);
  for (let y = 0; y < g.height; y++) {
    pressure.fill(zonalPressure(latitudeOf(g.height, y), 0), y * g.width, (y + 1) * g.width);
  }
  const wind = windFrom(g, cellKm, pressure);
  const source = new Float64Array(n);
  const sink = new Float64Array(n);
  const f = Float64Array.from(land);
  for (let j = 0; j < n; j++) {
    const l = land[j] ?? 0;
    source[j] = l / CLIMATE.landDays;
    sink[j] = l / CLIMATE.landDays + (1 - l) / CLIMATE.seaDays;
  }
  transport(g, cellKm, wind, eddy, source, sink, f, CLIMATE.interiorSweeps);
  return f;
}

interface SeasonInput {
  readonly land: Float64Array;
  readonly height: Float64Array;
  readonly mean: Float64Array;
  readonly amplitude: Float64Array;
  readonly currents: Float64Array;
}

/** Tormentas por fila: fuerza (fraction) y mezcla (km2 por día). En invierno bajan de latitud. */
function stormTrack(g: Grid, phase: -1 | 0 | 1) {
  const storm = new Float64Array(g.height);
  const eddy = new Float64Array(g.height);
  for (let y = 0; y < g.height; y++) {
    const lat = latitudeOf(g.height, y);
    const summer = lat > 0 ? phase : -phase;
    const at = Math.abs(lat - phase * CLIMATE.bandShiftDeg);
    const power = 1 - CLIMATE.stormWinter * summer;
    storm[y] = power * bump(at, CLIMATE.stormDeg, CLIMATE.stormWidthDeg);
    eddy[y] =
      CLIMATE.eddyKm2PerDay +
      CLIMATE.stormEddyKm2PerDay * (storm[y] ?? 0) +
      CLIMATE.tropicEddyKm2PerDay * bump(at, 0, CLIMATE.tropicWidthDeg);
  }
  return { storm, eddy };
}

/** Fuerza del aire que baja en los subtrópicos (fraction; más junto a las corrientes frías). */
function sinkingAir(latDeg: number, phase: -1 | 0 | 1, current: number): number {
  const at = Math.abs(latDeg - phase * CLIMATE.bandShiftDeg);
  const belt = bump(at, CLIMATE.sinkingDeg, CLIMATE.sinkingWidthDeg);
  const cold = 1 - CLIMATE.sinkingByCurrent * math.clamp(current / CLIMATE.currentC, -1, 1);
  return belt * Math.max(0, cold);
}

function season(g: Grid, cellKm: number, phase: -1 | 0 | 1, input: SeasonInput): SeasonState {
  const { width, height } = g;
  const n = width * height;
  const temperature = new Float64Array(n);
  const pressure = new Float64Array(n);
  for (let y = 0; y < height; y++) {
    const lat = latitudeOf(height, y);
    const summer = lat > 0 ? phase : -phase;
    let sum = 0;
    for (let x = 0; x < width; x++) {
      const j = y * width + x;
      const t = (input.mean[j] ?? 0) + summer * (input.amplitude[j] ?? 0);
      temperature[j] = t;
      sum += t;
    }
    // Bajas donde está más caliente que el resto de su latitud, altas donde está más frío.
    const zonal = sum / width;
    for (let x = 0; x < width; x++) {
      const j = y * width + x;
      pressure[j] = -CLIMATE.thermalHpaPerC * ((temperature[j] ?? 0) - zonal);
    }
  }
  gaussianBlur(g, pressure, CLIMATE.thermalBlurKm / cellKm);
  for (let y = 0; y < height; y++) {
    const p = zonalPressure(latitudeOf(height, y), phase * CLIMATE.bandShiftDeg);
    for (let x = 0; x < width; x++) {
      const j = y * width + x;
      pressure[j] = (pressure[j] ?? 0) + p;
    }
  }
  const wind = windFrom(g, cellKm, pressure);
  const { land, height: relief, currents } = input;
  const level = { grid: g, cellKm, land, height: relief, temperature, currents, wind };
  return { phase, temperature, wind, ...moisture(phase, level) };
}

/** Lo que ve el transporte de humedad en un nivel de la multigrilla. */
interface MoistureLevel {
  readonly grid: Grid;
  readonly cellKm: number;
  readonly land: Float64Array;
  readonly height: Float64Array;
  readonly temperature: Float64Array;
  readonly currents: Float64Array;
  readonly wind: Wind;
}

/** Promedia de a 2×2 celdas. */
function halve(g: Grid, f: Float64Array): Float64Array {
  const [w, h] = [g.width / 2, g.height / 2];
  const out = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = 2 * y * g.width + 2 * x;
      const j = i + g.width;
      out[y * w + x] = ((f[i] ?? 0) + (f[i + 1] ?? 0) + (f[j] ?? 0) + (f[j + 1] ?? 0)) / 4;
    }
  }
  return out;
}

/**
 * Agua en el aire y lluvia (mm por día) en régimen. Se resuelve de grueso a fino: las tormentas
 * mezclan a miles de km, y en la grilla fina sola harían falta cientos de barridos.
 */
function moisture(
  phase: -1 | 0 | 1,
  level: MoistureLevel,
): { rain: Float64Array; water: Float64Array } {
  const { grid: g } = level;
  if (g.width <= CLIMATE.coarsestWidth) {
    return solveMoisture(phase, level, null, CLIMATE.coarsestRounds);
  }
  const half: MoistureLevel = {
    grid: { width: g.width / 2, height: g.height / 2 },
    cellKm: level.cellKm * 2,
    land: halve(g, level.land),
    height: halve(g, level.height),
    temperature: halve(g, level.temperature),
    currents: halve(g, level.currents),
    wind: { u: halve(g, level.wind.u), v: halve(g, level.wind.v) },
  };
  const seed = resample(half.grid, moisture(phase, half).water, g);
  return solveMoisture(phase, level, seed, CLIMATE.moistureRounds);
}

function solveMoisture(
  phase: -1 | 0 | 1,
  level: MoistureLevel,
  seed: Float64Array | null,
  rounds: number,
): { rain: Float64Array; water: Float64Array } {
  const { grid: g, cellKm, wind, temperature } = level;
  const { width, height } = g;
  const n = width * height;
  const converge = convergenceOf(g, cellKm, wind);
  const { storm, eddy } = stormTrack(g, phase);
  const recycled = new Float64Array(n);
  const sinking = new Float64Array(n);
  const stable = new Float64Array(n);
  const capacity = new Float64Array(n);
  const lift = new Float64Array(n);
  const source = new Float64Array(n);
  const water = seed ?? new Float64Array(n);
  for (let y = 0; y < height; y++) {
    const up = y > 0 ? -width : 0;
    const down = y < height - 1 ? width : 0;
    const lat = latitudeOf(height, y);
    for (let x = 0; x < width; x++) {
      const j = y * width + x;
      const w = y * width + (x === 0 ? width - 1 : x - 1);
      const e = y * width + (x === width - 1 ? 0 : x + 1);
      const h = level.height[j] ?? 0;
      const l = level.land[j] ?? 0;
      const t = (temperature[j] ?? 0) - (CLIMATE.lapseRateCPerKm * h) / 1000;
      const at = columnCapacity(t);
      sinking[j] = sinkingAir(lat, phase, level.currents[j] ?? 0);
      const chill = Math.max(0, -(level.currents[j] ?? 0)) / CLIMATE.currentC;
      stable[j] = math.exp(-CLIMATE.inversion * chill);
      recycled[j] =
        CLIMATE.recycling * l * math.smoothstep(CLIMATE.recyclingFromC, CLIMATE.recyclingToC, t);
      capacity[j] = at;
      if (!seed) water[j] = 0.7 * at;
      source[j] = (1 - l) * CLIMATE.seaEvaporationPerDay * at;
      // Metros por día que sube el aire al entrar en la celda, con el viento.
      const ui = (wind.u[j] ?? 0) / cellKm;
      const vi = (wind.v[j] ?? 0) / cellKm;
      const rise = (k: number) => Math.max(0, h - (level.height[k] ?? 0));
      const climb =
        Math.abs(ui) * rise(ui > 0 ? w : e) + Math.abs(vi) * rise(vi > 0 ? j + up : j + down);
      lift[j] = climb / CLIMATE.orographicScaleM;
    }
  }
  const sink = new Float64Array(n);
  const rate = new Float64Array(n);
  const update = (first: boolean) => {
    for (let y = 0; y < height; y++) {
      const base = CLIMATE.rainPerDay + CLIMATE.stormRainPerDay * (storm[y] ?? 0);
      for (let x = 0; x < width; x++) {
        const j = y * width + x;
        const humid = Math.min(1.5, (water[j] ?? 0) / (capacity[j] ?? 1));
        const down = sinking[j] ?? 0;
        const lifted = base + CLIMATE.convergence * (converge[j] ?? 0);
        const next =
          (stable[j] ?? 1) *
          (Math.max(CLIMATE.minRainShare * base, lifted) + (lift[j] ?? 0)) *
          Math.sqrt(humid);
        // A mitad de camino con la vuelta anterior: sin esto, humedad y lluvia oscilan.
        const r = first ? next : ((rate[j] ?? 0) + next) / 2;
        rate[j] = r;
        const l = level.land[j] ?? 0;
        // En el aire seco la tierra también se seca: devuelve menos de lo que llueve.
        const rained =
          r * (1 - (recycled[j] ?? 0) * Math.min(1, humid / CLIMATE.recyclingHumidity));
        sink[j] = rained + (1 - l) * CLIMATE.seaEvaporationPerDay + CLIMATE.sinkingDryPerDay * down;
      }
    }
  };
  for (let round = 0; round < rounds; round++) {
    update(round === 0);
    transport(g, cellKm, wind, eddy, source, sink, water, 4);
  }
  update(false);
  for (let j = 0; j < n; j++) rate[j] = (rate[j] ?? 0) * (water[j] ?? 0);
  return { rain: rate, water };
}

const DAYS_PER_YEAR = 365.25;

/** Viento medio del año en la grilla del clima (km por día): lleva el polvo de los suelos. */
export interface MeanWind extends Wind {
  readonly grid: Grid;
  readonly cellKm: number;
}

export function computeClimate(
  g: Grid,
  elevation: Float32Array,
  ocean: Uint8Array,
  cellKm: number,
  options: ClimateOptions = {},
): Climate & { readonly wind: MeanWind } {
  const coarse = coarseClimate(g, elevation, ocean, cellKm, options);
  const { grid: c, seasons } = coarse;
  const n = c.width * c.height;
  // Los dos solsticios valen por una estación cada uno y el equinoccio por dos.
  const annual = new Float64Array(n);
  const ratio = new Float64Array(n);
  const windX = new Float64Array(n);
  const windY = new Float64Array(n);
  const [winter, equinox, summer] = seasons;
  const yearly = (k: 'u' | 'v') =>
    Float64Array.from(
      equinox?.wind[k] ?? [],
      (b, j) => ((winter?.wind[k][j] ?? 0) + 2 * b + (summer?.wind[k][j] ?? 0)) / 4,
    );
  const wetter = 1 + CLIMATE_SWING.rainfall * (options.rainfall ?? 0);
  for (let j = 0; j < n; j++) {
    const a = winter?.rain[j] ?? 0;
    const b = equinox?.rain[j] ?? 0;
    const d = summer?.rain[j] ?? 0;
    annual[j] = ((a + 2 * b + d) / 4) * DAYS_PER_YEAR * wetter;
    const north = j < n / 2 ? 1 : -1;
    ratio[j] = (north * (d - a)) / (d + a + 1e-6);
    // Viento medio pesado por lo que llueve con él: el que decide qué ladera es la húmeda.
    const total = a + 2 * b + d + 1e-9;
    const mix = (k: 'u' | 'v') =>
      ((winter?.wind[k][j] ?? 0) * a +
        2 * (equinox?.wind[k][j] ?? 0) * b +
        (summer?.wind[k][j] ?? 0) * d) /
      total;
    const [u, v] = [mix('u'), mix('v')];
    const speed = math.hypot(u, v) + 1e-9;
    windX[j] = u / speed;
    windY[j] = v / speed;
  }

  const { width, height } = g;
  const temperature = new Float32Array(width * height);
  const tempAmplitude = new Float32Array(width * height);
  const precipitation = new Float32Array(width * height);
  const precipSeasonality = new Float32Array(width * height);
  const s = c.width / width;
  for (let y = 0; y < height; y++) {
    const sy = (y + 0.5) * s - 0.5;
    const up = y > 0 ? -width : 0;
    const down = y < height - 1 ? width : 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const sx = (x + 0.5) * s - 0.5;
      const h = Math.max(0, elevation[i] ?? 0);
      temperature[i] = sample(c, coarse.mean, sx, sy) - (CLIMATE.lapseRateCPerKm * h) / 1000;
      tempAmplitude[i] = sample(c, coarse.amplitude, sx, sy);
      precipSeasonality[i] = math.clamp(sample(c, ratio, sx, sy), -1, 1);
      let rain = sample(c, annual, sx, sy);
      if (!ocean[i]) {
        const east = y * width + (x === width - 1 ? 0 : x + 1);
        const west = y * width + (x === 0 ? width - 1 : x - 1);
        const slope = (a: number, b: number) =>
          (Math.max(0, elevation[a] ?? 0) - Math.max(0, elevation[b] ?? 0)) / (2 * cellKm);
        const facing =
          slope(east, west) * sample(c, windX, sx, sy) +
          slope(i + down, i + up) * sample(c, windY, sx, sy);
        const most = CLIMATE.slopeRainMax;
        rain *= 1 + math.clamp(facing * CLIMATE.slopeRain, -most, most);
      }
      precipitation[i] = Math.max(CLIMATE.minPrecipMm, rain);
    }
  }
  const wind = { grid: c, cellKm: coarse.cellKm, u: yearly('u'), v: yearly('v') };
  return { temperature, tempAmplitude, precipitation, precipSeasonality, wind };
}
