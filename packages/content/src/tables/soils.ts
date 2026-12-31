// Suelos (P3.6): la clase de una celda es la PRIMERA fila cuyas condiciones cumple, en el orden de la
// tabla. Manda el material de origen (limo, ceniza, polvo) y, sin él, el clima y la edad.
import { z } from 'zod';
import { defineTable } from '../table';

const fraction = z.number().min(0).max(1);

export const Soils = defineTable(
  'soil',
  z
    .object({
      key: z.string(),
      /** Temperatura media anual: tMin ≤ T < tMax (celsius). */
      tMin: z.number().optional(),
      tMax: z.number().optional(),
      /** Temperatura de la estación cálida: summerMin ≤ T < summerMax (celsius). */
      summerMin: z.number().optional(),
      summerMax: z.number().optional(),
      /** Temperatura de la estación fría: winter < winterMax (celsius). */
      winterMax: z.number().optional(),
      /** Lluvia sobre el umbral de Köppen (ratio; ver `aridityOf`). */
      aridityMin: z.number().positive().optional(),
      aridityMax: z.number().positive().optional(),
      /** Estacionalidad máxima de la lluvia (ratio [−1, 1]): < 0 llueve en invierno. */
      seasonalityMax: z.number().min(-1).max(1).optional(),
      /** Pendiente (m por km). */
      slopeMin: z.number().positive().optional(),
      slopeMax: z.number().positive().optional(),
      /** Parte que se inunda, ceniza volcánica, polvo del viento y edad de la superficie (fraction). */
      floodedMin: fraction.optional(),
      ashMin: fraction.optional(),
      dustMin: fraction.optional(),
      ageMin: fraction.optional(),
      /** Fertilidad natural de un suelo joven de esta clase (fraction). */
      fertility: fraction,
      /** Laboreo (score [0, 1]): 0 se abre con un palo; 1 pide arado pesado y yunta. */
      heaviness: fraction,
      /** Cuánto de la tierra cultivable del bioma lo es sobre este suelo (ratio). */
      arable: z.number().min(0).max(1.5),
      /** Parte de la superficie con piedra o con arcilla a mano, y con hierro que juntó el agua (fraction). */
      stone: fraction,
      clay: fraction,
      ironstone: fraction,
    })
    .strict(),
  [
    {
      key: 'glacial',
      summerMax: 1,
      fertility: 0,
      heaviness: 1,
      arable: 0,
      stone: 0.5,
      clay: 0,
      ironstone: 0,
    },
    {
      key: 'permafrost',
      tMax: -4,
      fertility: 0.1,
      heaviness: 0.8,
      arable: 0.1,
      stone: 0.3,
      clay: 0.05,
      ironstone: 0,
    },
    {
      key: 'alluvial',
      floodedMin: 0.3,
      fertility: 0.9,
      heaviness: 0.45,
      arable: 1.3,
      stone: 0.02,
      clay: 0.8,
      ironstone: 0,
    },
    {
      key: 'peat',
      tMax: 9,
      aridityMin: 2.6,
      slopeMax: 1.5,
      fertility: 0.25,
      heaviness: 0.9,
      arable: 0.3,
      stone: 0.02,
      clay: 0.1,
      ironstone: 0.6,
    },
    {
      key: 'volcanic',
      ashMin: 0.3,
      aridityMin: 0.4,
      fertility: 0.85,
      heaviness: 0.3,
      arable: 1.2,
      stone: 0.5,
      clay: 0.3,
      ironstone: 0,
    },
    {
      key: 'thin',
      slopeMin: 18,
      fertility: 0.3,
      heaviness: 0.4,
      arable: 0.4,
      stone: 0.9,
      clay: 0.05,
      ironstone: 0,
    },
    {
      key: 'desertic',
      aridityMax: 0.5,
      fertility: 0.2,
      heaviness: 0.2,
      arable: 1,
      stone: 0.4,
      clay: 0.1,
      ironstone: 0,
    },
    {
      key: 'loess',
      dustMin: 0.3,
      tMax: 18,
      aridityMax: 2.4,
      fertility: 0.85,
      heaviness: 0.2,
      arable: 1.2,
      stone: 0.02,
      clay: 0.4,
      ironstone: 0,
    },
    {
      key: 'blackEarth',
      tMax: 15,
      summerMin: 17,
      winterMax: 0,
      aridityMax: 1.9,
      fertility: 0.95,
      heaviness: 0.7,
      arable: 1.2,
      stone: 0.05,
      clay: 0.5,
      ironstone: 0,
    },
    {
      key: 'podzol',
      tMax: 6,
      fertility: 0.3,
      heaviness: 0.3,
      arable: 0.7,
      stone: 0.3,
      clay: 0.1,
      ironstone: 0.4,
    },
    {
      key: 'laterite',
      tMin: 20,
      aridityMin: 1.1,
      ageMin: 0.5,
      fertility: 0.3,
      heaviness: 0.5,
      arable: 0.7,
      stone: 0.2,
      clay: 0.3,
      ironstone: 1,
    },
    {
      key: 'redTropical',
      tMin: 18,
      fertility: 0.5,
      heaviness: 0.5,
      arable: 0.9,
      stone: 0.2,
      clay: 0.4,
      ironstone: 0.3,
    },
    {
      key: 'terraRossa',
      tMin: 9,
      seasonalityMax: -0.1,
      aridityMax: 2.6,
      fertility: 0.55,
      heaviness: 0.3,
      arable: 0.9,
      stone: 0.6,
      clay: 0.5,
      ironstone: 0,
    },
    {
      key: 'brownEarth',
      fertility: 0.65,
      heaviness: 0.65,
      arable: 1,
      stone: 0.2,
      clay: 0.5,
      ironstone: 0,
    },
  ],
);

/** Clima, terreno y material de una celda, para clasificar su suelo. */
export interface SoilSite {
  /** celsius: media anual, estación cálida y estación fría. */
  temperature: number;
  summer: number;
  winter: number;
  /** ratio. */
  aridity: number;
  seasonality: number;
  /** m por km. */
  slope: number;
  /** fraction. */
  flooded: number;
  ash: number;
  dust: number;
  age: number;
}

/** Primera fila que cumple (índice de `Soils`). */
export function classifySoil(s: SoilSite): number {
  const rows = Soils.rows;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r === undefined) break;
    if (r.tMin !== undefined && s.temperature < r.tMin) continue;
    if (r.tMax !== undefined && s.temperature >= r.tMax) continue;
    if (r.summerMin !== undefined && s.summer < r.summerMin) continue;
    if (r.summerMax !== undefined && s.summer >= r.summerMax) continue;
    if (r.winterMax !== undefined && s.winter >= r.winterMax) continue;
    if (r.aridityMin !== undefined && s.aridity < r.aridityMin) continue;
    if (r.aridityMax !== undefined && s.aridity >= r.aridityMax) continue;
    if (r.seasonalityMax !== undefined && s.seasonality >= r.seasonalityMax) continue;
    if (r.slopeMin !== undefined && s.slope < r.slopeMin) continue;
    if (r.slopeMax !== undefined && s.slope >= r.slopeMax) continue;
    if (r.floodedMin !== undefined && s.flooded < r.floodedMin) continue;
    if (r.ashMin !== undefined && s.ash < r.ashMin) continue;
    if (r.dustMin !== undefined && s.dust < r.dustMin) continue;
    if (r.ageMin !== undefined && s.age < r.ageMin) continue;
    return i;
  }
  return rows.length - 1;
}
