// Especies silvestres domesticables (P3.8): plantas y animales arquetípicos. Dónde vive cada una lo
// deciden su clima, el continente donde apareció y hasta dónde llegó sola. Domesticarlas es P4.
import { z } from 'zod';
import { defineTable } from '../table';

export const SPECIES_KINDS = ['cereal', 'tuber', 'legume', 'largeMammal', 'bird'] as const;
export const SPECIES_USES = ['food', 'traction', 'fibre', 'mount'] as const;

const ratio = z.number().min(-1).max(1);

export const WildSpecies = defineTable(
  'wildSpecies',
  z
    .object({
      key: z.string(),
      kind: z.enum(SPECIES_KINDS),
      /** Clima donde vive silvestre; lo que falta no la limita. */
      climate: z
        .object({
          /** Media anual, estación fría y estación cálida (celsius). */
          tMin: z.number().optional(),
          tMax: z.number().optional(),
          winterMin: z.number().optional(),
          winterMax: z.number().optional(),
          summerMin: z.number().optional(),
          summerMax: z.number().optional(),
          /** Lluvia (mm_per_year). */
          rainMin: z.number().nonnegative(),
          rainMax: z.number().positive(),
          /** Estacionalidad de la lluvia (ratio [−1, 1]): > 0 llueve en verano. */
          seasonalityMin: ratio.optional(),
          seasonalityMax: ratio.optional(),
        })
        .strict(),
      /** Focos donde apareció, cada uno en un lugar al azar (count). */
      homelands: z.number().int().positive(),
      /** Hasta dónde se expandió sola desde un foco, por terreno de su clima (km). */
      rangeKm: z.number().positive(),
      /** Dificultad de domesticación (score [0, 1]): 0 casi se cultiva sola; 1 no se deja. */
      difficulty: z.number().min(0).max(1),
      /** Alimento que da recién domesticada (tons_per_year por km2 de cultivo o de pastura). */
      yield: z.number().positive(),
      uses: z.array(z.enum(SPECIES_USES)).min(1),
    })
    .strict(),
  [
    {
      key: 'wheat',
      kind: 'cereal',
      climate: { winterMin: -3, summerMin: 18, rainMin: 250, rainMax: 850, seasonalityMax: -0.1 },
      homelands: 1,
      rangeKm: 2500,
      difficulty: 0.2,
      yield: 60,
      uses: ['food'],
    },
    {
      key: 'barley',
      kind: 'cereal',
      climate: { winterMin: -6, summerMin: 15, rainMin: 200, rainMax: 750, seasonalityMax: 0.1 },
      homelands: 1,
      rangeKm: 3500,
      difficulty: 0.2,
      yield: 60,
      uses: ['food'],
    },
    {
      key: 'rice',
      kind: 'cereal',
      climate: { winterMin: 2, summerMin: 23, rainMin: 1000, rainMax: 4000, seasonalityMin: 0.15 },
      homelands: 2,
      rangeKm: 3500,
      difficulty: 0.35,
      yield: 120,
      uses: ['food'],
    },
    {
      key: 'maize',
      kind: 'cereal',
      climate: { winterMin: 8, summerMin: 19, rainMin: 500, rainMax: 1500, seasonalityMin: 0.2 },
      homelands: 1,
      rangeKm: 1800,
      difficulty: 0.75,
      yield: 80,
      uses: ['food'],
    },
    {
      key: 'millet',
      kind: 'cereal',
      climate: {
        tMin: 5,
        summerMin: 20,
        winterMax: 6,
        rainMin: 300,
        rainMax: 800,
        seasonalityMin: 0.2,
      },
      homelands: 2,
      rangeKm: 3000,
      difficulty: 0.25,
      yield: 45,
      uses: ['food'],
    },
    {
      key: 'sorghum',
      kind: 'cereal',
      climate: { tMin: 21, rainMin: 300, rainMax: 1100, seasonalityMin: 0.2 },
      homelands: 1,
      rangeKm: 3500,
      difficulty: 0.35,
      yield: 50,
      uses: ['food'],
    },
    {
      key: 'potato',
      kind: 'tuber',
      climate: { winterMin: 1, summerMax: 17, rainMin: 400, rainMax: 1800 },
      homelands: 1,
      rangeKm: 2500,
      difficulty: 0.55,
      yield: 250,
      uses: ['food'],
    },
    {
      key: 'yam',
      kind: 'tuber',
      climate: { tMin: 23, rainMin: 1000, rainMax: 2800 },
      homelands: 3,
      rangeKm: 3000,
      difficulty: 0.4,
      yield: 200,
      uses: ['food'],
    },
    {
      key: 'cassava',
      kind: 'tuber',
      climate: { tMin: 22, rainMin: 700, rainMax: 2200 },
      homelands: 1,
      rangeKm: 2500,
      difficulty: 0.5,
      yield: 250,
      uses: ['food'],
    },
    {
      key: 'lentil',
      kind: 'legume',
      climate: { winterMin: -3, summerMin: 18, rainMin: 250, rainMax: 800, seasonalityMax: 0 },
      homelands: 1,
      rangeKm: 3000,
      difficulty: 0.3,
      yield: 30,
      uses: ['food'],
    },
    {
      key: 'bean',
      kind: 'legume',
      climate: { winterMin: 7, summerMin: 17, rainMin: 500, rainMax: 1800, seasonalityMin: 0.1 },
      homelands: 2,
      rangeKm: 3500,
      difficulty: 0.35,
      yield: 35,
      uses: ['food'],
    },
    {
      key: 'soybean',
      kind: 'legume',
      climate: {
        tMin: 5,
        summerMin: 20,
        winterMax: 7,
        rainMin: 450,
        rainMax: 1300,
        seasonalityMin: 0.15,
      },
      homelands: 1,
      rangeKm: 2500,
      difficulty: 0.4,
      yield: 40,
      uses: ['food'],
    },
    {
      key: 'cattle',
      kind: 'largeMammal',
      climate: { tMin: 3, tMax: 26, rainMin: 300, rainMax: 1500 },
      homelands: 1,
      rangeKm: 9000,
      difficulty: 0.6,
      yield: 4,
      uses: ['food', 'traction', 'fibre'],
    },
    {
      key: 'buffalo',
      kind: 'largeMammal',
      climate: { tMin: 20, rainMin: 1000, rainMax: 3500 },
      homelands: 1,
      rangeKm: 4000,
      difficulty: 0.6,
      yield: 4,
      uses: ['food', 'traction'],
    },
    {
      key: 'sheep',
      kind: 'largeMammal',
      climate: { tMin: 2, tMax: 18, rainMin: 150, rainMax: 800 },
      homelands: 1,
      rangeKm: 4500,
      difficulty: 0.3,
      yield: 3,
      uses: ['food', 'fibre'],
    },
    {
      key: 'goat',
      kind: 'largeMammal',
      climate: { tMin: 4, tMax: 24, rainMin: 100, rainMax: 700 },
      homelands: 1,
      rangeKm: 5000,
      difficulty: 0.3,
      yield: 2.5,
      uses: ['food', 'fibre'],
    },
    {
      key: 'horse',
      kind: 'largeMammal',
      climate: { tMin: -5, tMax: 13, rainMin: 150, rainMax: 650 },
      homelands: 1,
      rangeKm: 8000,
      difficulty: 0.8,
      yield: 1.5,
      uses: ['food', 'traction', 'mount'],
    },
    {
      key: 'donkey',
      kind: 'largeMammal',
      climate: { tMin: 18, rainMin: 50, rainMax: 450 },
      homelands: 1,
      rangeKm: 4000,
      difficulty: 0.6,
      yield: 0.8,
      uses: ['traction', 'mount'],
    },
    {
      key: 'camel',
      kind: 'largeMammal',
      climate: { tMin: 3, rainMin: 10, rainMax: 250 },
      homelands: 2,
      rangeKm: 5000,
      difficulty: 0.8,
      yield: 0.6,
      uses: ['food', 'traction', 'fibre', 'mount'],
    },
    {
      key: 'llama',
      kind: 'largeMammal',
      climate: { winterMin: -6, summerMax: 17, rainMin: 150, rainMax: 1100 },
      homelands: 1,
      rangeKm: 3500,
      difficulty: 0.6,
      yield: 1.5,
      uses: ['food', 'fibre'],
    },
    {
      key: 'pig',
      kind: 'largeMammal',
      climate: { tMin: 5, rainMin: 500, rainMax: 3500 },
      homelands: 2,
      rangeKm: 9000,
      difficulty: 0.35,
      yield: 5,
      uses: ['food'],
    },
    {
      key: 'chicken',
      kind: 'bird',
      climate: { tMin: 20, rainMin: 900, rainMax: 3500 },
      homelands: 1,
      rangeKm: 4000,
      difficulty: 0.35,
      yield: 2,
      uses: ['food'],
    },
    {
      key: 'goose',
      kind: 'bird',
      climate: { tMin: -2, tMax: 16, rainMin: 400, rainMax: 1600 },
      homelands: 2,
      rangeKm: 6000,
      difficulty: 0.4,
      yield: 1.5,
      uses: ['food', 'fibre'],
    },
  ],
);

/** Clima de un lugar para decidir si una especie vive ahí. */
export interface Habitat {
  /** celsius: media anual, estación cálida y estación fría. */
  temperature: number;
  summer: number;
  winter: number;
  /** mm_per_year. */
  rain: number;
  /** ratio [−1, 1]. */
  seasonality: number;
}

/** ¿El clima le sirve a la especie (índice de `WildSpecies`)? */
export function toleratesClimate(species: number, h: Habitat): boolean {
  const c = WildSpecies.rows[species]?.climate;
  if (c === undefined) return false;
  return (
    h.rain >= c.rainMin &&
    h.rain < c.rainMax &&
    (c.tMin === undefined || h.temperature >= c.tMin) &&
    (c.tMax === undefined || h.temperature < c.tMax) &&
    (c.winterMin === undefined || h.winter >= c.winterMin) &&
    (c.winterMax === undefined || h.winter < c.winterMax) &&
    (c.summerMin === undefined || h.summer >= c.summerMin) &&
    (c.summerMax === undefined || h.summer < c.summerMax) &&
    (c.seasonalityMin === undefined || h.seasonality >= c.seasonalityMin) &&
    (c.seasonalityMax === undefined || h.seasonality < c.seasonalityMax)
  );
}
