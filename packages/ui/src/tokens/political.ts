// Paleta política final (P2.4, D63 y D68): 12 tonos de atlas escolar. Módulo propio y mínimo: la
// pantalla de entrada importa los colores y no debe arrastrar el resto (L-027).
import type { PoliticalPalette } from '../political/palette';

/** Opacidad del relleno político (fraction): de cerca y de lejos. */
export const POLITICAL_FILL_OPACITY = { near: 0.35, far: 0.75 } as const;

/**
 * K = 12. Los choques se miden sobre lo que se VE en el atlas: el color ya mezclado con la tierra
 * (en luz lineal, como el shader) a la opacidad de lejos, y no sobre el color puro. Así, el par más
 * parecido queda en ΔE00 7,7 en la peor de las 4 visiones; la paleta provisoria, medida igual, daba
 * 5,1. Se buscó con recocido sobre el hex ya cuantizado (L-026), con la saturación de los claros
 * limitada para que ninguno parezca fluorescente.
 */
export const POLITICAL_PALETTE: PoliticalPalette = {
  colors: [
    '#d9837d',
    '#e1ce7f',
    '#a3a53e',
    '#dbf1c2',
    '#acccb3',
    '#c8f3e7',
    '#86cbcc',
    '#8898ed',
    '#9a99c7',
    '#d0c2ff',
    '#f5deff',
    '#bb90a4',
  ],
  over: { land: '#ebe8cf', opacity: POLITICAL_FILL_OPACITY.far },
  thresholdDeltaE2000: 7,
  clashPairs: [],
};
