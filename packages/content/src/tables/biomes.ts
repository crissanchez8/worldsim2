// Biomas v2 (P3.4, D77): 14 clases. La clasificación de una celda de tierra es la PRIMERA fila cuyas
// condiciones cumple, en el orden de la tabla. En vez de lluvia sola usa la aridez, como Köppen:
// los mismos 400 mm son pradera en un clima frío y semidesierto en uno cálido.
import { z } from 'zod';
import { defineTable } from '../table';

const fraction = z.number().min(0).max(1);

export const Biomes = defineTable(
  'biome',
  z
    .object({
      key: z.string(),
      /** Temperatura media anual: la celda cumple si tMin ≤ T < tMax (celsius). */
      tMin: z.number().optional(),
      tMax: z.number().optional(),
      /** Temperatura de la estación cálida: summerMin ≤ T < summerMax (celsius). Con menos de 10
       *  no crecen árboles; con más de 21, el suelo se seca en verano y gana el pasto. */
      summerMin: z.number().optional(),
      summerMax: z.number().optional(),
      /** Temperatura de la estación fría: winterMin ≤ T < winterMax (celsius). */
      winterMin: z.number().optional(),
      winterMax: z.number().optional(),
      /** Aridez: lluvia / umbral de Köppen (ratio). < 0,5 desierto; < 1 semiárido. */
      aridityMin: z.number().positive().optional(),
      aridityMax: z.number().positive().optional(),
      /** Estacionalidad de la lluvia (ratio [−1, 1]): > 0 llueve en verano, < 0 en invierno. */
      seasonalityMin: z.number().min(-1).max(1).optional(),
      seasonalityMax: z.number().min(-1).max(1).optional(),
      /** Altura mínima sobre el nivel del mar (m). */
      minElevation: z.number().optional(),
      /** Parte de la celda que se inunda (fraction). */
      floodedMin: fraction.optional(),
      /** Atracción para asentarse (score [0, 1]): densidad de provincias y población inicial. */
      habitability: fraction,
      /** Parte de la tierra apta para cultivo sin riego (fraction), antes de suelo y pendiente.
       *  Calibrada contra la Tierra con `ws earth` (D105). */
      arable: fraction,
      /** Qué parte de la vegetación son árboles (fraction): de ahí sale la madera. */
      trees: fraction,
      /** Multiplicador del tiempo de viaje por el terreno (ratio; 1 = llanura abierta). */
      moveCost: z.number().positive(),
    })
    .strict(),
  [
    { key: 'ice', summerMax: 1, habitability: 0, arable: 0, trees: 0, moveCost: 3 },
    {
      key: 'alpine',
      summerMax: 10,
      minElevation: 1500,
      habitability: 0.05,
      arable: 0.02,
      trees: 0.15,
      moveCost: 3,
    },
    { key: 'tundra', summerMax: 10, habitability: 0.1, arable: 0.01, trees: 0.05, moveCost: 1.5 },
    {
      key: 'hotDesert',
      tMin: 17,
      aridityMax: 0.5,
      habitability: 0.06,
      arable: 0.02,
      trees: 0.05,
      moveCost: 1.8,
    },
    {
      key: 'coldDesert',
      aridityMax: 0.5,
      habitability: 0.1,
      arable: 0.04,
      trees: 0.05,
      moveCost: 1.6,
    },
    {
      key: 'wetland',
      floodedMin: 0.5,
      aridityMin: 1.2,
      habitability: 0.45,
      arable: 0.35,
      trees: 0.4,
      moveCost: 2,
    },
    { key: 'taiga', tMax: 3.5, habitability: 0.25, arable: 0.16, trees: 0.95, moveCost: 1.6 },
    {
      key: 'mediterranean',
      tMin: 9,
      tMax: 21,
      winterMin: 2,
      aridityMin: 1,
      aridityMax: 2.6,
      seasonalityMax: -0.25,
      habitability: 0.85,
      arable: 0.7,
      trees: 0.5,
      moveCost: 1.2,
    },
    {
      key: 'steppe',
      tMax: 17,
      aridityMax: 1.2,
      habitability: 0.4,
      arable: 0.45,
      trees: 0.05,
      moveCost: 1,
    },
    {
      key: 'grassland',
      tMax: 18,
      summerMin: 21,
      aridityMax: 1.8,
      habitability: 0.75,
      arable: 0.85,
      trees: 0.1,
      moveCost: 1,
    },
    {
      key: 'temperateForest',
      winterMax: 13,
      aridityMin: 1.2,
      habitability: 0.8,
      arable: 0.75,
      trees: 0.95,
      moveCost: 1.4,
    },
    {
      key: 'savanna',
      aridityMax: 1.6,
      habitability: 0.55,
      arable: 0.6,
      trees: 0.3,
      moveCost: 1.1,
    },
    {
      key: 'monsoonForest',
      aridityMax: 2.2,
      habitability: 0.7,
      arable: 0.7,
      trees: 0.85,
      moveCost: 1.6,
    },
    { key: 'tropicalForest', habitability: 0.45, arable: 0.5, trees: 1, moveCost: 2.2 },
  ],
);

/** Clima y terreno de una celda, para clasificarla. */
export interface BiomeSite {
  /** celsius: media anual y semiamplitud. */
  temperature: number;
  amplitude: number;
  /** mm_per_year. */
  precipitation: number;
  /** ratio [−1, 1]. */
  seasonality: number;
  /** m. */
  elevation: number;
  /** fraction. */
  flooded: number;
}

/**
 * Lluvia sobre el umbral de aridez de Köppen (ratio). El umbral (mm) sube con el calor y con la parte
 * de la lluvia que cae en verano, cuando más se evapora.
 */
export function aridityOf(
  site: Pick<BiomeSite, 'temperature' | 'precipitation' | 'seasonality'>,
): number {
  const threshold = 20 * site.temperature + 140 * (1 + site.seasonality);
  return site.precipitation / Math.max(MIN_THRESHOLD_MM, threshold);
}
/** Piso del umbral en climas helados (mm_per_year): ahí la nieve no se evapora. */
const MIN_THRESHOLD_MM = 80;

/** Primera fila que cumple (índice de `Biomes`). */
export function classifyBiome(site: BiomeSite): number {
  const rows = Biomes.rows;
  const summer = site.temperature + site.amplitude;
  const winter = site.temperature - site.amplitude;
  const aridity = aridityOf(site);
  for (let i = 0; i < rows.length; i++) {
    const b = rows[i];
    if (b === undefined) break;
    if (b.tMin !== undefined && site.temperature < b.tMin) continue;
    if (b.tMax !== undefined && site.temperature >= b.tMax) continue;
    if (b.summerMin !== undefined && summer < b.summerMin) continue;
    if (b.summerMax !== undefined && summer >= b.summerMax) continue;
    if (b.winterMin !== undefined && winter < b.winterMin) continue;
    if (b.winterMax !== undefined && winter >= b.winterMax) continue;
    if (b.aridityMin !== undefined && aridity < b.aridityMin) continue;
    if (b.aridityMax !== undefined && aridity >= b.aridityMax) continue;
    if (b.seasonalityMin !== undefined && site.seasonality < b.seasonalityMin) continue;
    if (b.seasonalityMax !== undefined && site.seasonality >= b.seasonalityMax) continue;
    if (b.minElevation !== undefined && site.elevation < b.minElevation) continue;
    if (b.floodedMin !== undefined && site.flooded < b.floodedMin) continue;
    return i;
  }
  return rows.length - 1;
}
