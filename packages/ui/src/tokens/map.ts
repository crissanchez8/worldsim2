// Tokens cartográficos (P2.4, dirección C · Atlas suizo, D68). El mapa los lee como números (los
// convierte a RGB al armar el shader); la UI, como custom properties en la leyenda y los gráficos.
import { POLITICAL_FILL_OPACITY, POLITICAL_PALETTE } from './political';

export const MAP = {
  /** Fondo de la escena y horizonte. */
  sky: '#fbfbfa',
  water: { shallow: '#cfe2ee', deep: '#a9c8de', lake: '#c4dcea', river: '#5e8fb8' },
  /** Tintes hipsométricos: [elevación (m), color], de menor a mayor. */
  land: [
    [0, '#dfe7d0'],
    [500, '#ebe8cf'],
    [1500, '#e6d9bf'],
    [3000, '#d8cdbf'],
    [4500, '#f2f0ec'],
  ],
  /** Sombra del relieve: violácea, como en Imhof. */
  reliefShadow: '#6c6f8c',
  coast: { color: '#4f7ea3', opacity: 0.65, px: 1 },
  /** Mar más claro junto a la costa: cuánto en la orilla y hasta dónde llega (px). */
  shelf: { color: '#ffffff', opacity: 0.22, px: 9 },
  graticule: { color: '#5e8fb8', opacity: 0.16, px: 0.8, degrees: 10 },
  political: {
    /** Opacidad del relleno de cerca (deja ver el relieve) y de lejos (atlas). */
    fill: POLITICAL_FILL_OPACITY,
    /** La frontera es el tono del propio relleno, oscurecido por este factor (lineal). */
    borderDarken: 0.42,
    borderOpacity: 0.95,
    /** Grosor (px) por zoom. */
    borderPx: { far: 1.4, near: 2 },
    halo: { color: '#ffffff', opacity: 0.55, px: 4 },
  },
  provinceBorder: { color: '#5a5a5a', opacity: 0.45, px: { far: 0, near: 0.9 } },
  selection: { color: '#1e1e1e', opacity: 0.16 },
  /** Símbolos: tinta con filete blanco, para leerse sobre cualquier relleno. */
  symbol: { ink: '#1f1f1f', halo: '#ffffff', battle: '#a31d1f' },
  label: { ink: '#2e2e2e', water: '#2f5f86', halo: '#ffffff', haloPx: 2 },
} as const;

/**
 * Categórica de los biomas, por clave de contenido (`Biomes`, D77): cada uno cerca de su color
 * natural y a ΔE00 ≥ 10 de los otros 13 en las cuatro visiones.
 */
export const BIOME_COLOR = {
  ice: '#e5f6fe',
  alpine: '#a39ea6',
  tundra: '#c3cbc8',
  taiga: '#627b6f',
  temperateForest: '#819125',
  grassland: '#d2df7e',
  steppe: '#c6a665',
  mediterranean: '#9c7754',
  coldDesert: '#d4c1a7',
  hotDesert: '#ffefca',
  savanna: '#e8a90c',
  monsoonForest: '#789e81',
  tropicalForest: '#336542',
  wetland: '#3c8589',
} as const;

/**
 * Rampas de los modos de mapa. Las secuenciales van de menos (claro) a más (oscuro); la divergente
 * tiene el neutro en el medio. Claridad monótona y pasos distinguibles también con daltonismo.
 */
export const RAMP = {
  /** Cantidad de gente o cosas: densidad, urbanización. */
  quantity: ['#eaf5fc', '#bddbf0', '#90c1e4', '#63a6d7', '#447fb2', '#275b8e', '#0b376a'],
  /** Valor o intensidad: riqueza, precios, control. */
  value: ['#f8f4de', '#ebd9af', '#e2bc82', '#db9c55', '#b37341', '#8b4d2e', '#622a1c'],
  /** Por debajo y por encima de una referencia: crecimiento, estabilidad. */
  diverging: [
    '#0a4475',
    '#4076a4',
    '#74abd6',
    '#b7d2e6',
    '#f4f4f2',
    '#e9cbb0',
    '#d59466',
    '#a15e3c',
    '#6d2b16',
  ],
} as const;

/**
 * Series de gráficos, en orden fijo (nunca se ciclan: la 7.ª va a "otros"). Validadas con
 * `dataviz` sobre blanco: separación con daltonismo ≥ 8 entre vecinas y contraste ≥ 3:1.
 */
export const SERIES_COLOR = [
  '#1f6fa8',
  '#c96a12',
  '#0f8f6a',
  '#8a55b8',
  '#a08200',
  '#c4405c',
] as const;

/** Bandas de eras en la línea de tiempo: gris azulado que se oscurece. */
export const ERA_COLOR = ['#eef0f0', '#e2e7e9', '#d4dce0', '#c4d0d6', '#b1c1c9'] as const;

export { POLITICAL_PALETTE };
