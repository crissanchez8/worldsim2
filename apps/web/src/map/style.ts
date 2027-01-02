// Estilo del mapa (D68, dirección C · Atlas suizo): los tokens cartográficos del Design System,
// pasados a los números que necesita el shader. Acá no se inventa ningún color.
//
// Colores en sRGB 0–255. Distancias de dibujo en px de pantalla; elevaciones en m.
import { BIOME_COLOR, MAP, RAMP } from '@ws/ui/tokens';
import { hexToRgb } from './colors';

export const MAP_STYLE = {
  /** Fondo de la escena y niebla. */
  sky: hexToRgb(MAP.sky),
  water: {
    shallow: hexToRgb(MAP.water.shallow),
    deep: hexToRgb(MAP.water.deep),
    lake: hexToRgb(MAP.water.lake),
    river: hexToRgb(MAP.water.river),
  },
  /** Tintes hipsométricos: color por elevación (m), interpolado entre paradas crecientes. */
  land: MAP.land.map(([m, hex]) => [m, hexToRgb(hex)] as const),
  /** Hielo de la glaciación: el mismo color que el bioma. */
  ice: hexToRgb(BIOME_COLOR.ice),
  /** Hacia dónde tiende la ladera en sombra. */
  reliefShadow: hexToRgb(MAP.reliefShadow),
  coast: { ...MAP.coast, color: hexToRgb(MAP.coast.color) },
  shelf: { ...MAP.shelf, color: hexToRgb(MAP.shelf.color) },
  /** Fertilidad del suelo, de nada a mucha. */
  fertility: RAMP.value.map(hexToRgb),
  /** Meridianos y paralelos cada `degrees` (el mundo mide 360° × 180°). */
  graticule: { ...MAP.graticule, color: hexToRgb(MAP.graticule.color) },
  political: {
    ...MAP.political,
    halo: { ...MAP.political.halo, color: hexToRgb(MAP.political.halo.color) },
  },
  provinceBorder: { ...MAP.provinceBorder, color: hexToRgb(MAP.provinceBorder.color) },
  selection: { ...MAP.selection, color: hexToRgb(MAP.selection.color) },
  symbol: {
    ink: hexToRgb(MAP.symbol.ink),
    halo: hexToRgb(MAP.symbol.halo),
    battle: hexToRgb(MAP.symbol.battle),
  },
} as const;
