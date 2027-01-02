// Parámetros de mundo (docs/model.md §4.1): tamaños y tipos de mapa. Los tipos se definen en
// placas (DEVELOPMENT_PLAN §12): cuántas hay, cuántas son continentales y si se agrupan.
import { z } from 'zod';
import { defineTable } from '../table';

const count = z.number().int().positive();
const fraction = z.number().min(0).max(1);

export const WorldSizes = defineTable(
  'worldSize',
  z.object({
    key: z.string(),
    /** Ancho del ráster (count, celdas; el perímetro E-O con wrap). Potencia de 2 para el render. */
    width: count,
    /** Alto del ráster (count, celdas; de polo a polo). */
    height: count,
    /** Provincias objetivo (count; D21: ≈1.500 en el mediano). */
    provinceTarget: count,
    /** Zonas marítimas objetivo (count). */
    seaZoneTarget: count,
  }),
  [
    // Para tests y desarrollo: 4 veces menos celdas (de ~39 km), provincias más grandes.
    { key: 'small', width: 1024, height: 512, provinceTarget: 400, seaZoneTarget: 110 },
    // Por defecto (D21; spike A: 2048×1024 a 60 fps). Celdas de ~19,6 km.
    { key: 'medium', width: 2048, height: 1024, provinceTarget: 1500, seaZoneTarget: 400 },
  ],
);

export const MapTypes = defineTable(
  'mapType',
  z.object({
    key: z.string(),
    /** Placas tectónicas (count). */
    plates: count,
    /** Continentes (count, ≤ plates): cada uno viaja sobre una placa, sin tener su forma. */
    continents: count,
    /** Radio del continente más grande sobre el del más chico (ratio). */
    sizeSpread: z.number().min(1),
    /**
     * Cómo se reparten: cada uno por su lado, juntos en un supercontinente o en anillo alrededor de
     * una placa oceánica (un mar casi cerrado).
     */
    layout: z.enum(['spread', 'cluster', 'ring']),
    /** Peso del ruido en la costa (ratio): más alto = costas recortadas, islas y mares interiores. */
    coastNoise: z.number().positive(),
    /** Fracción de tierra sugerida (fraction) para la pantalla de crear mundo. */
    defaultLandFraction: fraction,
  }),
  [
    {
      key: 'continents',
      plates: 15,
      continents: 6,
      sizeSpread: 2.2,
      layout: 'spread',
      coastNoise: 1.7,
      defaultLandFraction: 0.3,
    },
    {
      key: 'pangaea',
      plates: 13,
      continents: 5,
      sizeSpread: 1.6,
      layout: 'cluster',
      coastNoise: 1.4,
      defaultLandFraction: 0.3,
    },
    {
      key: 'archipelago',
      plates: 26,
      continents: 18,
      sizeSpread: 2.4,
      layout: 'spread',
      coastNoise: 2.6,
      defaultLandFraction: 0.2,
    },
    {
      key: 'smallContinents',
      plates: 22,
      continents: 13,
      sizeSpread: 1.4,
      layout: 'spread',
      coastNoise: 1.5,
      defaultLandFraction: 0.27,
    },
    {
      key: 'inlandSea',
      plates: 15,
      continents: 8,
      sizeSpread: 1.7,
      layout: 'ring',
      coastNoise: 1.7,
      defaultLandFraction: 0.35,
    },
    {
      // Casi todo ruido: penínsulas, golfos e islas de todos los tamaños, sin continentes claros.
      key: 'fractal',
      plates: 18,
      continents: 9,
      sizeSpread: 2,
      layout: 'spread',
      coastNoise: 4,
      defaultLandFraction: 0.3,
    },
  ],
);
