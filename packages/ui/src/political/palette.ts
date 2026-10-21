// Paleta política PROVISORIA (P2.4): la reemplazan los tokens del Design System después del
// checkpoint 1 (dirección elegida). El algoritmo no depende de estos colores: recibe K y la matriz
// de choques. Si cambian los colores o el umbral, el test de la paleta falla y muestra los pares
// nuevos.

export interface PoliticalPalette {
  /** Colores sRGB en hex (#rrggbb), uno por slot: K = colors.length. */
  readonly colors: readonly string[];
  /**
   * Umbral de choque en ΔE00 (CIEDE2000, adimensional; ~1 = diferencia apenas perceptible): por
   * debajo, en la visión normal o en alguna simulada, dos colores chocan.
   */
  readonly thresholdDeltaE2000: number;
  /** Pares (a < b) que chocan además de la diagonal, calculados con `buildClashPairs`. */
  readonly clashPairs: readonly (readonly [number, number])[];
}

/**
 * PROVISORIA: ver el encabezado. K = 14, el mayor K para el que se encontró (en OKLCH con
 * L 0,52–0,88 y C 0,05–0,16, tonos repartidos en 3 luminosidades) una paleta SIN pares en choque
 * a ΔE00 ≥ 10 en las 4 visiones (mínimo 10,6 después de cuantizar a hex). Con la matriz identidad,
 * la probabilidad de que dos reinos que se encuentran choquen es 1/K: en 16 mundos medianos, K = 14
 * dejó sin cambios al 92,6 % de las polities (K = 12: 91,1 %) y el grado máximo de una polity fue
 * 12 < K. Detalle y números: docs/phases/P02/paleta-politica.md.
 */
export const PROVISIONAL_POLITICAL_PALETTE: PoliticalPalette = {
  colors: [
    '#d1ac01',
    '#ecdb53',
    '#cbe29c',
    '#8ca350',
    '#62c4a2',
    '#5ef5d1',
    '#61949c',
    '#94a9ff',
    '#badbff',
    '#b96ecf',
    '#b1a5c8',
    '#ffb9c4',
    '#d26264',
    '#ff7f88',
  ],
  thresholdDeltaE2000: 10,
  clashPairs: [],
};
