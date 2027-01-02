// Recursos del suelo (P3.7). Los minerales están en yacimientos, cada uno donde la geología lo forma;
// piedra, arcilla y madera están repartidas y se miden por provincia (`ProvinceStatic`).
import { z } from 'zod';
import { defineTable } from '../table';

/** Ambientes donde se forma un yacimiento (los calcula worldgen celda por celda). */
export const DEPOSIT_ORIGINS = [
  'arc', // arco volcánico joven: pórfidos y vetas
  'collision', // cordillera joven sin volcanes: granitos
  'oldRange', // raíz de una cordillera gastada
  'shield', // corteza vieja y quieta
  'basin', // cuenca que juntó sedimento
  'placer', // arena de un río que baja de una cordillera
  'evaporite', // cuenca seca donde se evapora el agua
  'saltCoast', // costa seca y cálida
  'weathering', // hierro que concentran la laterita, el podzol y el pantano
] as const;
export type DepositOrigin = (typeof DEPOSIT_ORIGINS)[number];

const score = z.number().min(0).max(1);

export const Resources = defineTable(
  'resource',
  z
    .object({
      key: z.string(),
      /** Innovación que hace falta para aprovecharlo (clave de `Innovations`); sin ella, basta la mano. */
      technology: z.string().optional(),
      /**
       * Cuánto se concentra en pocas regiones del mundo (score [0, 1]): 0 aparece donde haya terreno
       * apto; 1 solo en unas pocas franjas, como el estaño.
       */
      clustering: score,
      origins: z.array(
        z
          .object({
            origin: z.enum(DEPOSIT_ORIGINS),
            /** Yacimientos (count) por millón de km2 de terreno del todo apto. */
            density: z.number().positive(),
            /** Contenido aprovechable con técnica anterior a 1900 (tons): mediana. */
            tons: z.number().positive(),
            /** Dispersión del logaritmo del contenido (e-folds). */
            spread: z.number().positive(),
            /** Accesibilidad (score [0, 1]): 1 aflora y se saca a mano; 0 está hondo y se inunda. */
            access: z.tuple([score, score]),
          })
          .strict(),
      ),
    })
    .strict(),
  [
    {
      key: 'copper',
      technology: 'copper',
      clustering: 0.4,
      origins: [
        { origin: 'arc', density: 14, tons: 200_000, spread: 1.4, access: [0.2, 0.8] },
        { origin: 'oldRange', density: 7, tons: 100_000, spread: 1.3, access: [0.3, 0.9] },
        { origin: 'basin', density: 0.7, tons: 400_000, spread: 1.3, access: [0.1, 0.7] },
      ],
    },
    {
      key: 'tin',
      technology: 'bronze',
      clustering: 1,
      origins: [
        { origin: 'collision', density: 3, tons: 40_000, spread: 1.4, access: [0.2, 0.8] },
        { origin: 'oldRange', density: 3, tons: 60_000, spread: 1.4, access: [0.3, 0.9] },
        { origin: 'placer', density: 6, tons: 15_000, spread: 1.1, access: [0.7, 1] },
      ],
    },
    {
      key: 'iron',
      technology: 'iron',
      clustering: 0,
      origins: [
        { origin: 'weathering', density: 7, tons: 2_000_000, spread: 1.2, access: [0.7, 1] },
        { origin: 'shield', density: 1.6, tons: 150_000_000, spread: 1.5, access: [0.4, 1] },
        { origin: 'oldRange', density: 8, tons: 20_000_000, spread: 1.4, access: [0.3, 0.9] },
        { origin: 'arc', density: 5, tons: 15_000_000, spread: 1.4, access: [0.3, 0.8] },
        { origin: 'basin', density: 1.2, tons: 40_000_000, spread: 1.4, access: [0.2, 0.8] },
      ],
    },
    {
      key: 'gold',
      clustering: 0.5,
      origins: [
        { origin: 'placer', density: 25, tons: 25, spread: 1.4, access: [0.8, 1] },
        { origin: 'arc', density: 5, tons: 80, spread: 1.5, access: [0.2, 0.7] },
        { origin: 'oldRange', density: 4, tons: 80, spread: 1.5, access: [0.2, 0.7] },
        { origin: 'shield', density: 0.25, tons: 200, spread: 1.7, access: [0.1, 0.6] },
      ],
    },
    {
      key: 'silver',
      technology: 'copper',
      clustering: 0.6,
      origins: [
        { origin: 'arc', density: 9, tons: 3000, spread: 1.6, access: [0.2, 0.7] },
        { origin: 'oldRange', density: 6, tons: 1500, spread: 1.4, access: [0.2, 0.7] },
        { origin: 'collision', density: 3, tons: 1500, spread: 1.4, access: [0.2, 0.7] },
      ],
    },
    {
      key: 'coal',
      clustering: 0.5,
      origins: [
        { origin: 'basin', density: 6, tons: 500_000_000, spread: 1.6, access: [0.1, 0.9] },
      ],
    },
    {
      key: 'salt',
      clustering: 0,
      origins: [
        { origin: 'saltCoast', density: 60, tons: 50_000_000, spread: 0.8, access: [0.9, 1] },
        { origin: 'evaporite', density: 3, tons: 300_000_000, spread: 1.2, access: [0.6, 1] },
        { origin: 'basin', density: 1.5, tons: 1_000_000_000, spread: 1.2, access: [0.1, 0.7] },
      ],
    },
    { key: 'stone', clustering: 0, origins: [] },
    { key: 'clay', clustering: 0, origins: [] },
    { key: 'timber', clustering: 0, origins: [] },
  ],
);
