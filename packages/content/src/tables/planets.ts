// Planetas listos de "Crear" (P3.12, D101): juegos de parámetros con nombre. No entran en
// `CONTENT_TABLES`: solo completan el formulario y no cambian ningún mundo, así que tampoco su hash.
import { z } from 'zod';
import { defineTable } from '../table';
import { MapTypes } from './world';

const score = z.number().min(-1).max(1);

export const Planets = defineTable(
  'planet',
  z.object({
    key: z.string(),
    /** Clave de `MapTypes`. */
    mapType: z.string().refine((key) => MapTypes.rows.some((r) => r.key === key)),
    /** Fracción del planeta que no es mar. */
    landFraction: z.number().min(0).max(1),
    /** Edad del relieve (score [0, 1]; 0,5 = como la Tierra). */
    worldAge: z.number().min(0).max(1),
    /** Desvíos de temperatura y de lluvia (score [−1, 1]; 0 = como la Tierra). */
    temperature: score,
    rainfall: score,
  }),
  [
    {
      key: 'earth',
      mapType: 'continents',
      landFraction: 0.3,
      worldAge: 0.5,
      temperature: 0,
      rainfall: 0,
    },
    {
      // Montañas jóvenes: altas, y el centro del continente queda seco detrás.
      key: 'pangaea',
      mapType: 'pangaea',
      landFraction: 0.3,
      worldAge: 0.25,
      temperature: 0,
      rainfall: 0,
    },
    {
      // +2 °C y +20 % de lluvia.
      key: 'islands',
      mapType: 'archipelago',
      landFraction: 0.2,
      worldAge: 0.5,
      temperature: 0.4,
      rainfall: 0.5,
    },
    {
      key: 'inland',
      mapType: 'inlandSea',
      landFraction: 0.35,
      worldAge: 0.5,
      temperature: 0,
      rainfall: 0,
    },
    {
      // −3 °C.
      key: 'ice',
      mapType: 'fractal',
      landFraction: 0.3,
      worldAge: 0.5,
      temperature: -0.6,
      rainfall: 0,
    },
    {
      // Montañas muy gastadas y −10 % de lluvia.
      key: 'old',
      mapType: 'smallContinents',
      landFraction: 0.27,
      worldAge: 1,
      temperature: 0,
      rainfall: -0.25,
    },
  ],
);
