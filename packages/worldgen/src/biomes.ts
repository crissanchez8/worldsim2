// Biomas v2 (P3.4; tabla en `@ws/content`), vegetación y habitabilidad por celda (densidad de provincias y
// población inicial).
import { aridityOf, Biomes, classifyBiome } from '@ws/content';
import { math, rng } from '@ws/core';
import type { Climate } from './climate';
import { BIOME, HYDROLOGY, PROVINCES, REFERENCE_WIDTH } from './config';
import { Water } from './hydrology';
import { createPerm, fbmField } from './noise';
import { D8_DX, D8_DY, type Grid } from './raster';

/** Sin bioma (agua). */
export const NO_BIOME = 255;

const SUB_WARMER = 1;
const SUB_WETTER = 2;

export interface BiomeInput {
  readonly elevation: Float32Array;
  readonly water: Uint8Array;
  readonly climate: Climate;
  readonly local: LocalClimate;
  /** score [0, 255]. */
  readonly floodplain: Uint8Array;
  /** 1 = plataforma que estuvo en seco (P3.9): también tuvo su bioma. */
  readonly exposed: Uint8Array;
}

/** Clima de cada celda con sus diferencias locales (laderas, bolsones): lo que ven planta y suelo. */
export interface LocalClimate {
  /** celsius. */
  readonly temperature: Float64Array;
  /** mm_per_year. */
  readonly precipitation: Float64Array;
}

/**
 * Suma ruido al clima, que es liso: hace de lo que el modelo no ve (laderas, incendios, exposición).
 * Sin él las fronteras seguirían la isoterma.
 */
export function localClimate(
  seed: number,
  g: Grid,
  cellKm: number,
  climate: Climate,
): LocalClimate {
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenClimate);
  const noise = (sub: number) =>
    fbmField(
      createPerm(stream.sub(sub).at(0, 0)),
      g,
      BIOME.noiseKm / cellKm,
      BIOME.noiseOctaves,
      BIOME.noiseGain,
      2,
    );
  const warmer = noise(SUB_WARMER);
  const wetter = noise(SUB_WETTER);
  const n = g.width * g.height;
  const temperature = new Float64Array(n);
  const precipitation = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    temperature[i] = (climate.temperature[i] ?? 0) + BIOME.noiseC * (warmer[i] ?? 0);
    precipitation[i] =
      (climate.precipitation[i] ?? 0) * math.exp(BIOME.noiseRain * (wetter[i] ?? 0));
  }
  return { temperature, precipitation };
}

/** Bioma y vegetación (score [0, 255]) por celda de tierra, incluida la que después cubrió el mar. */
export function computeBiomes(
  g: Grid,
  input: BiomeInput,
): { biome: Uint8Array; vegetation: Uint8Array } {
  const { elevation, water, climate, local, floodplain, exposed } = input;
  const n = g.width * g.height;
  const biome = new Uint8Array(n);
  const vegetation = new Uint8Array(n);
  const site = {
    temperature: 0,
    amplitude: 0,
    precipitation: 0,
    seasonality: 0,
    elevation: 0,
    flooded: 0,
  };
  for (let i = 0; i < n; i++) {
    if (water[i] !== Water.land && !exposed[i]) {
      biome[i] = NO_BIOME;
      continue;
    }
    site.temperature = local.temperature[i] ?? 0;
    site.amplitude = climate.tempAmplitude[i] ?? 0;
    site.precipitation = local.precipitation[i] ?? 0;
    site.seasonality = climate.precipSeasonality[i] ?? 0;
    site.elevation = elevation[i] ?? 0;
    site.flooded = (floodplain[i] ?? 0) / 255;
    biome[i] = classifyBiome(site);
    // Crece con el agua hasta saturar y con el calor de la estación cálida.
    const water01 = 1 - math.exp(-BIOME.vegetationByAridity * aridityOf(site));
    const warm = math.smoothstep(
      BIOME.growthFromC,
      BIOME.growthToC,
      site.temperature + site.amplitude,
    );
    vegetation[i] = Math.round(255 * water01 * warm);
  }
  return { biome, vegetation };
}

/** Máximo desnivel (m) con los 4 vecinos de la celda. */
export function slopeAt(g: Grid, elevation: Float32Array, i: number): number {
  const { width, height } = g;
  const x = i % width;
  const y = (i - x) / width;
  const h = elevation[i] ?? 0;
  let max = 0;
  for (let k = 0; k < 8; k += 2) {
    const ny = y + (D8_DY[k] ?? 0);
    if (ny < 0 || ny >= height) continue;
    const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
    const d = Math.abs(h - (elevation[j] ?? 0));
    if (d > max) max = d;
  }
  return max;
}

/** Factor de pendiente (fraction): 1 en llano, 0 desde la pendiente máxima habitable. */
export function slopeFactor(g: Grid, slopeM: number): number {
  const max = (PROVINCES.maxHabitableSlopeM * REFERENCE_WIDTH) / g.width;
  return Math.max(0, 1 - slopeM / max);
}

/** Habitabilidad por celda (score [0, 1]): bioma × pendiente + río + costa; 0 en el agua. */
export function computeHabitability(
  g: Grid,
  elevation: Float32Array,
  water: Uint8Array,
  biome: Uint8Array,
  flow: Float32Array,
  exposed: Uint8Array,
): Float32Array {
  const { width, height } = g;
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    if (water[i] !== Water.land && !exposed[i]) continue;
    let h =
      (Biomes.rows[biome[i] ?? 0]?.habitability ?? 0) * slopeFactor(g, slopeAt(g, elevation, i));
    if ((flow[i] ?? 0) >= HYDROLOGY.riverMinFlow) h += PROVINCES.riverHabitability;
    const x = i % width;
    const y = (i - x) / width;
    for (let k = 0; k < 8; k++) {
      const ny = y + (D8_DY[k] ?? 0);
      if (ny < 0 || ny >= height) continue;
      const j = ny * width + ((x + (D8_DX[k] ?? 0) + width) % width);
      // En la plataforma cuenta la costa de entonces, no la de hoy.
      if (water[j] !== Water.land && !(exposed[i] && exposed[j])) {
        h += PROVINCES.coastHabitability;
        break;
      }
    }
    out[i] = Math.min(1, h);
  }
  return out;
}
