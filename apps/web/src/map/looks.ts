// Estilo del mapa. `p1` es el de P1 y todavía es el valor por defecto; `suizo` es la dirección
// elegida (D68), armada desde los tokens cartográficos del Design System, y se ve con `?look=suizo`.
// En P2.11 pasa a ser el único y `p1` desaparece. Los looks de las direcciones descartadas
// (Grabado, Observatorio) quedan en el historial (f93a43b).
//
// Colores en sRGB 0–255. Distancias de dibujo en px de pantalla; elevaciones en m.
import { MAP } from '@ws/ui/tokens';
import { hexToRgb, type Rgb } from './colors';
import { BORDERS, PALETTE, SEMANTIC_ZOOM } from './config';
import type { LookId } from './look-id';

/** Cómo se pinta la tierra debajo del relleno político. */
export type LandStyle =
  /** Color del bioma dominante (P1). */
  | { readonly mode: 'biome' }
  /** Un solo color (papel, placa). */
  | { readonly mode: 'flat'; readonly color: Rgb }
  /** Tintes hipsométricos: color por elevación (m), interpolado entre paradas crecientes. */
  | { readonly mode: 'hypso'; readonly stops: readonly (readonly [number, Rgb])[] };

export interface MapLook {
  readonly id: LookId;
  /** Fondo de la escena y niebla. */
  readonly sky: Rgb;
  readonly water: {
    readonly shallow: Rgb;
    readonly deep: Rgb;
    readonly lake: Rgb;
    readonly river: Rgb;
    /** Luz plana del agua (multiplicador); null = la de P1 (ambiente + sol). */
    readonly light: number | null;
    /** Bandas de profundidad (count); 0 = continuo. */
    readonly bands: number;
    /**
     * Caudal relativo mínimo de los ríos visibles a cualquier zoom (0–1, escala log): generalización
     * cartográfica, solo los ríos grandes. 0 = el de P1 (depende del zoom).
     */
    readonly riverMinT: number;
  };
  readonly land: LandStyle;
  /** Sombreado del relieve: 0 = sin sombra, 1 = completo; la sombra tiende a `shadow`. */
  readonly shade: { readonly strength: number; readonly shadow: Rgb | null };
  /** Línea de costa (mar y lagos); null = sin línea. */
  readonly coast: { readonly color: Rgb; readonly alpha: number; readonly px: number } | null;
  /** Curvas de nivel en tierra; null = sin curvas. */
  readonly contours: {
    readonly intervalM: number;
    readonly color: Rgb;
    readonly alpha: number;
    readonly px: number;
  } | null;
  /** Retícula de meridianos y paralelos cada `degrees` (el mundo mide 360° × 180°). */
  readonly graticule: {
    readonly degrees: number;
    readonly color: Rgb;
    readonly alpha: number;
    readonly px: number;
  } | null;
  readonly political: {
    /** Opacidad del relleno de cerca y de lejos (fraction). */
    readonly fillNear: number;
    readonly fillFar: number;
    /** Banda de color a lo largo de la frontera (coloreado de contorno): ancho y opacidad extra. */
    readonly band: { readonly px: number; readonly alpha: number } | null;
    /** Halo claro a ambos lados de la frontera. */
    readonly halo: { readonly px: number; readonly color: Rgb; readonly alpha: number } | null;
    /** Línea de frontera: color fijo o `darken` (el tono del relleno, oscurecido por `darken`). */
    readonly border:
      | { readonly color: Rgb; readonly alpha: number; readonly px: number }
      | { readonly darken: number; readonly alpha: number; readonly px: number };
  };
  /** Fronteras de provincia; `alpha` multiplica a la del zoom semántico (`BORDERS.provinceAlpha`). */
  readonly provinceBorder: { readonly color: Rgb; readonly alpha: number };
  readonly selection: { readonly color: Rgb; readonly alpha: number };
}

export const LOOKS: Readonly<Record<LookId, MapLook>> = {
  p1: {
    id: 'p1',
    sky: [(PALETTE.sky >> 16) & 0xff, (PALETTE.sky >> 8) & 0xff, PALETTE.sky & 0xff],
    water: {
      shallow: PALETTE.waterShallow,
      deep: PALETTE.waterDeep,
      lake: PALETTE.lake,
      river: PALETTE.river,
      light: null,
      bands: 0,
      riverMinT: 0,
    },
    land: { mode: 'biome' },
    shade: { strength: 1, shadow: null },
    coast: null,
    contours: null,
    graticule: null,
    political: {
      fillNear: SEMANTIC_ZOOM.fillNear,
      fillFar: SEMANTIC_ZOOM.fillFar,
      band: null,
      halo: null,
      border: { color: PALETTE.politicalBorder, alpha: 0.85, px: BORDERS.politicalPx },
    },
    provinceBorder: { color: PALETTE.provinceBorder, alpha: 1 },
    selection: { color: PALETTE.selection, alpha: 0.3 },
  },

  suizo: {
    id: 'suizo',
    sky: hexToRgb(MAP.sky),
    water: {
      shallow: hexToRgb(MAP.water.shallow),
      deep: hexToRgb(MAP.water.deep),
      lake: hexToRgb(MAP.water.lake),
      river: hexToRgb(MAP.water.river),
      light: 1,
      bands: 0,
      riverMinT: 0.3,
    },
    land: { mode: 'hypso', stops: MAP.land.map(([m, hex]) => [m, hexToRgb(hex)] as const) },
    shade: { strength: 1, shadow: hexToRgb(MAP.reliefShadow) },
    coast: { color: hexToRgb(MAP.coast.color), alpha: MAP.coast.opacity, px: MAP.coast.px },
    contours: null,
    graticule: {
      degrees: MAP.graticule.degrees,
      color: hexToRgb(MAP.graticule.color),
      alpha: MAP.graticule.opacity,
      px: MAP.graticule.px,
    },
    political: {
      fillNear: MAP.political.fill.near,
      fillFar: MAP.political.fill.far,
      band: null,
      halo: {
        px: MAP.political.halo.px,
        color: hexToRgb(MAP.political.halo.color),
        alpha: MAP.political.halo.opacity,
      },
      border: {
        darken: MAP.political.borderDarken,
        alpha: MAP.political.borderOpacity,
        px: MAP.political.borderPx.far,
      },
    },
    provinceBorder: {
      color: hexToRgb(MAP.provinceBorder.color),
      alpha: MAP.provinceBorder.opacity,
    },
    selection: { color: hexToRgb(MAP.selection.color), alpha: MAP.selection.opacity },
  },
};
