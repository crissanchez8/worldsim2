// `@ws/ui/tokens`: fuente única del Design System (D61). La paleta política tiene además su propio
// módulo liviano, que exporta `@ws/ui/political`.
export { COLOR, type ColorToken, CONTRAST_PAIRS, type ContrastPair, MIN_CONTRAST } from './color';
export { BIOME_COLOR, ERA_COLOR, MAP, RAMP, SERIES_COLOR } from './map';
export { POLITICAL_FILL_OPACITY, POLITICAL_PALETTE } from './political';
export { CONTROL, LAYER, LAYOUT, MOTION, RADIUS, RULE, SHADOW, SPACE } from './shape';
export {
  BATTLE_SEGMENTS,
  BATTLE_STROKE,
  CAPITAL_BANDS,
  SETTLEMENT_BANDS,
  type SymbolBands,
} from './symbol';
export {
  FONT,
  MAP_LABEL,
  type MapLabelStyle,
  MEASURE_CH,
  NUMERIC,
  TYPE,
  type TypeStyle,
} from './type';
