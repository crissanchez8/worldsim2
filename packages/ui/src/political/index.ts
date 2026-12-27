// `@ws/ui/political`: coloreo político como vista derivada (P2.4, D63). Sin React ni imports del
// motor: recibe arrays planos. La utilidad que arma la matriz con culori (`clash-build.ts`) no se
// exporta: es solo de desarrollo y tests.
export { clashMatrix, type ClashMatrix, clashPairsOf, validateClashMatrix } from './clash';
export {
  type ColoringOptions,
  type ColoringStats,
  PoliticalColoring,
  type ProvinceGraphInput,
} from './coloring';
export type { PoliticalPalette } from './palette';
export { POLITICAL_PALETTE } from '../tokens/political';
export { NO_SLOT } from './slot';
