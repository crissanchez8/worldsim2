// Forma de una paleta política (P2.4, D63). El algoritmo no depende de los colores: recibe K y la
// matriz de choques. La paleta vigente es un token del Design System (`tokens/political.ts`).

export interface PoliticalPalette {
  /** Colores sRGB en hex (#rrggbb), uno por slot: K = colors.length. */
  readonly colors: readonly string[];
  /** Cómo se ven: mezclados sobre esta tierra (hex) a esta opacidad (fraction), en luz lineal. */
  readonly over: { readonly land: string; readonly opacity: number };
  /**
   * Umbral de choque en ΔE00 (CIEDE2000, adimensional; ~1 = diferencia apenas perceptible), sobre
   * los colores mezclados: por debajo, en la visión normal o en alguna simulada, dos chocan.
   */
  readonly thresholdDeltaE2000: number;
  /** Pares (a < b) que chocan además de la diagonal, calculados con `buildClashPairs`. */
  readonly clashPairs: readonly (readonly [number, number])[];
}
