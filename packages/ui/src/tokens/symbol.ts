// Geometría de los símbolos de asentamiento (px, desde el centro), compartida por el SVG de la
// leyenda (`MapSymbol`) y el shader del mapa: son la misma figura en los dos lados.
//
// Cada símbolo son hasta cuatro radios crecientes, del centro hacia afuera: tinta hasta `core`,
// blanco hasta `inner`, tinta hasta `ring` y filete blanco hasta `outer`.
export interface SymbolBands {
  readonly shape: 'circle' | 'square';
  readonly core: number;
  readonly inner: number;
  readonly ring: number;
  readonly outer: number;
}

/** Por nivel del contenido: 0 aldea … 4 metrópolis. Abiertos, llenos y con anillo. */
export const SETTLEMENT_BANDS: readonly SymbolBands[] = [
  { shape: 'circle', core: 0, inner: 1.3, ring: 2.5, outer: 3 },
  { shape: 'circle', core: 0, inner: 2.1, ring: 3.3, outer: 3.8 },
  { shape: 'circle', core: 2.4, inner: 2.4, ring: 2.4, outer: 3.7 },
  { shape: 'circle', core: 3.4, inner: 3.4, ring: 3.4, outer: 4.7 },
  { shape: 'circle', core: 3.4, inner: 5.4, ring: 6.6, outer: 7.4 },
];
export const CAPITAL_BANDS: SymbolBands = { shape: 'square', core: 4, inner: 4, ring: 4, outer: 5 };

/**
 * Batalla: segmentos [x0, y0, x1, y1] de la mitad derecha (la otra es su espejo), y hacia abajo.
 * Dos hojas cruzadas con su guarda.
 */
export const BATTLE_SEGMENTS = [
  [0, 0, 4.6, 4.6],
  [0, 0, 4.6, -4.6],
  [5.2, 1.8, 1.8, 5.2],
] as const;
/** Ancho del trazo de la batalla y del filete blanco a cada lado (px). */
export const BATTLE_STROKE = { ink: 1.5, halo: 1 } as const;
