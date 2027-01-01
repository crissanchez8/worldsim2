// Suelos (P3.6; tabla en `@ws/content`): material de origen (limo de los ríos, ceniza, polvo del
// viento), clima y edad de la superficie → clase, fertilidad y tierra cultivable por celda.
import { aridityOf, Biomes, classifySoil, Soils } from '@ws/content';
import { math, rng } from '@ws/core';
import { type LocalClimate, slopeAt, slopeFactor } from './biomes';
import type { Climate, MeanWind } from './climate';
import { AGE, SOIL } from './config';
import { sample } from './field';
import { Water } from './hydrology';
import { createPerm, fbmField } from './noise';
import { atAge } from './params';
import { type Grid, latitudeOf } from './raster';
import type { Geology } from './terrain';
import { transport } from './transport';

/** Sin suelo (agua). */
export const NO_SOIL = 255;

/** Sub-stream de `worldgenClimate` (1 y 2 son de los biomas). */
const SUB_FERTILITY = 3;
const SUB_ICE_EDGE = 4;

export interface SoilInput {
  readonly elevation: Float32Array;
  readonly water: Uint8Array;
  readonly climate: Climate;
  readonly local: LocalClimate;
  readonly wind: MeanWind;
  readonly biome: Uint8Array;
  /** score [0, 255]. */
  readonly vegetation: Uint8Array;
  readonly floodplain: Uint8Array;
  readonly volcanism: Uint8Array;
  readonly geology: Geology;
  /** 1 = plataforma que estuvo en seco (P3.9): también tuvo suelo. */
  readonly exposed: Uint8Array;
  /** Edad del relieve (score [0, 1]). */
  readonly worldAge: number;
}

export interface SoilFields {
  /** Índice de `Soils`; NO_SOIL en el agua. */
  readonly soil: Uint8Array;
  /** Fertilidad natural (score [0, 255]). */
  readonly fertility: Uint8Array;
  /** Tierra apta para cultivo (fraction). No se guarda por celda: se promedia por provincia. */
  readonly arable: Float32Array;
}

/**
 * Edad de la superficie (fraction): 1 en un escudo que nadie renovó en cientos de millones de años,
 * 0 donde hay montañas, volcanes, sedimento nuevo o pasó el hielo.
 */
export function surfaceAge(
  orogen: number,
  oldOrogen: number,
  basin: number,
  ash: number,
  latDeg: number,
): number {
  const ice = math.smoothstep(SOIL.iceFromLat, SOIL.iceFullLat, Math.abs(latDeg));
  const renewed = Math.max(
    orogen,
    ash,
    SOIL.oldOrogenRenewal * oldOrogen,
    SOIL.basinRenewal * basin,
  );
  return 1 - Math.max(math.clamp01(renewed), ice);
}

/** Polvo (fraction) en la grilla del viento: sale de tierra pelada y cae a sotavento. */
export function dustField(seed: number, g: Grid, cellKm: number, input: SoilInput): Float64Array {
  const { wind, vegetation, water, elevation } = input;
  const c = wind.grid;
  const step = g.width / c.width;
  const n = c.width * c.height;
  const source = new Float64Array(n);
  const cells = step * step;
  // Al pie de los hielos de la última glaciación no crecía nada y los ríos dejaban harina de roca. El
  // borde avanzaba en lóbulos, no por un paralelo.
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenClimate).sub(SUB_ICE_EDGE);
  const lobes = fbmField(
    createPerm(stream.at(0, 0)),
    c,
    SOIL.iceLobeKm / wind.cellKm,
    SOIL.iceLobeOctaves,
    0.5,
    1,
  );
  const outwash = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const lat =
      Math.abs(latitudeOf(c.height, Math.floor(j / c.width))) + SOIL.iceLobeDeg * (lobes[j] ?? 0);
    outwash[j] =
      SOIL.outwash *
      math.smoothstep(SOIL.outwashFromLat, SOIL.outwashFullLat, lat) *
      (1 - math.smoothstep(SOIL.outwashFullLat, SOIL.outwashToLat, lat));
  }
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      const i = y * g.width + x;
      if (water[i] !== Water.land) continue;
      const bare = 1 - (vegetation[i] ?? 0) / 255;
      const j = Math.floor(y / step) * c.width + Math.floor(x / step);
      const low = (elevation[i] ?? 0) < SOIL.outwashMaxM ? (outwash[j] ?? 0) : 0;
      source[j] = (source[j] ?? 0) + Math.max(bare * bare * bare, low) / cells;
    }
  }
  const sink = new Float64Array(n).fill(1 / SOIL.dustDays);
  for (let j = 0; j < n; j++) source[j] = (source[j] ?? 0) / SOIL.dustDays;
  const eddy = new Float64Array(c.height).fill(SOIL.dustEddyKm2PerDay);
  const f = new Float64Array(n);
  transport(c, wind.cellKm, wind, eddy, source, sink, f, SOIL.dustRounds);
  for (let j = 0; j < n; j++) f[j] = Math.min(1, (f[j] ?? 0) / SOIL.dustFull);
  return f;
}

export function computeSoils(seed: number, g: Grid, cellKm: number, input: SoilInput): SoilFields {
  const { elevation, water, climate, local, biome, vegetation, floodplain, volcanism, geology } =
    input;
  const { exposed } = input;
  const leachLoss = SOIL.leachLoss * atAge(AGE.leaching, input.worldAge);
  const n = g.width * g.height;
  const soil = new Uint8Array(n).fill(NO_SOIL);
  const fertility = new Uint8Array(n);
  const arable = new Float32Array(n);
  const dust = dustField(seed, g, cellKm, input);
  const c = input.wind.grid;
  const step = g.width / c.width;
  const patches = fbmField(
    createPerm(rng.createRng(seed).stream(rng.Streams.worldgenClimate).sub(SUB_FERTILITY).at(0, 0)),
    g,
    SOIL.patchKm / cellKm,
    SOIL.patchOctaves,
    0.5,
    4,
  );
  const site = {
    temperature: 0,
    summer: 0,
    winter: 0,
    aridity: 0,
    seasonality: 0,
    slope: 0,
    flooded: 0,
    ash: 0,
    dust: 0,
    age: 0,
  };
  const dry = { temperature: 0, precipitation: 0, seasonality: 0 };
  for (let y = 0; y < g.height; y++) {
    const lat = latitudeOf(g.height, y);
    for (let x = 0; x < g.width; x++) {
      const i = y * g.width + x;
      if (water[i] !== Water.land && !exposed[i]) continue;
      const slopeM = slopeAt(g, elevation, i);
      dry.temperature = local.temperature[i] ?? 0;
      dry.precipitation = local.precipitation[i] ?? 0;
      dry.seasonality = climate.precipSeasonality[i] ?? 0;
      site.temperature = dry.temperature;
      const amplitude = climate.tempAmplitude[i] ?? 0;
      site.summer = dry.temperature + amplitude;
      site.winter = dry.temperature - amplitude;
      site.aridity = aridityOf(dry);
      site.seasonality = dry.seasonality;
      site.slope = slopeM / cellKm;
      site.flooded = (floodplain[i] ?? 0) / 255;
      site.ash = (volcanism[i] ?? 0) / 255;
      // El polvo solo se queda donde hay pasto que lo frene.
      const trap = Math.min(1, (vegetation[i] ?? 0) / SOIL.dustTrapVegetation);
      site.dust = trap * sample(c, dust, (x + 0.5) / step - 0.5, (y + 0.5) / step - 0.5);
      site.age = surfaceAge(
        (geology.orogen[i] ?? 0) / 255,
        (geology.oldOrogen[i] ?? 0) / 255,
        (geology.basin[i] ?? 0) / 255,
        site.ash,
        lat,
      );
      const kind = classifySoil(site);
      const row = Soils.rows[kind];
      soil[i] = kind;

      // La lluvia cálida lava los nutrientes: cuanto más vieja la superficie, menos quedan.
      const leaching =
        math.smoothstep(SOIL.leachFromAridity, SOIL.leachToAridity, site.aridity) *
        math.smoothstep(SOIL.leachFromC, SOIL.leachToC, site.temperature);
      const worn = 1 - leachLoss * leaching * site.age;
      const patch = 1 + SOIL.patchShare * (patches[i] ?? 0);
      const f = math.clamp01((row?.fertility ?? 0) * worn * patch);
      fertility[i] = Math.round(255 * f);

      // El limo se cultiva aunque alrededor haya desierto: es agua del río, no de la lluvia.
      const season = math.smoothstep(SOIL.growFromC, SOIL.growToC, site.summer);
      const upland = (Biomes.rows[biome[i] ?? 0]?.arable ?? 0) * (row?.arable ?? 0);
      const share = math.lerp(upland, SOIL.floodArable * season, site.flooded);
      arable[i] = Math.min(SOIL.maxArable, share) * slopeFactor(g, slopeM);
    }
  }
  return { soil, fertility, arable };
}
