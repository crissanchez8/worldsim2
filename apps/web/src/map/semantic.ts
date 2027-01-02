// Zoom semántico v0 (puro): de la distancia de la cámara salen los parámetros que leen los
// shaders. De lejos plano coloreado, de cerca relieve.
import { MAP_STYLE } from './style';
import { RIVERS, scaleForWidth, SEMANTIC_ZOOM, SHADING_EXAGGERATION } from './config';

export interface SemanticState {
  /** 1 = relieve completo, 0 = plano (adimensional). */
  readonly relief: number;
  /** Elevación (m) → altura en el mundo (celdas), con exageración y relieve. */
  readonly heightScale: number;
  /** Lo mismo, solo para el sombreado (con exageración extra y piso de sombreado). */
  readonly shadeScale: number;
  /** Opacidad del relleno de provincias (fraction). */
  readonly fillOpacity: number;
  /** Opacidad de las fronteras de provincia (fraction). */
  readonly provinceBorderAlpha: number;
  /** Grosor de la frontera política (px). */
  readonly politicalBorderPx: number;
  /** Nivel mínimo de los asentamientos que se dibujan (0–4). */
  readonly settlementMinLevel: number;
  /** Lo mismo en los modos físicos, donde las ciudades solo ubican. */
  readonly physicalMinLevel: number;
  /** Caudal relativo mínimo de los ríos visibles (0–1). */
  readonly riverMinT: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * @param distance distancia cámara-objetivo (celdas)
 * @param width ancho del mundo (celdas): escala las distancias de referencia
 * @param metersPerCell lado de una celda (m)
 * @param exaggeration exageración vertical (adimensional)
 */
export function semanticState(
  distance: number,
  width: number,
  metersPerCell: number,
  exaggeration: number,
): SemanticState {
  const s = scaleForWidth(width);
  const z = SEMANTIC_ZOOM;
  const relief = smoothstep(z.reliefFlatDistance * s, z.reliefFullDistance * s, distance);
  const metersToUnits = exaggeration / metersPerCell;
  const far = 1 - relief;
  const { fill, borderPx } = MAP_STYLE.political;
  return {
    relief,
    heightScale: metersToUnits * relief,
    shadeScale:
      metersToUnits * SHADING_EXAGGERATION * (z.flatShading + (1 - z.flatShading) * relief),
    fillOpacity: fill.near + (fill.far - fill.near) * far,
    provinceBorderAlpha:
      MAP_STYLE.provinceBorder.opacity *
      smoothstep(z.provinceBordersHidden * s, z.provinceBordersFull * s, distance),
    politicalBorderPx: borderPx.near + (borderPx.far - borderPx.near) * far,
    settlementMinLevel: z.settlementMinLevel.find(([from]) => distance >= from * s)?.[1] ?? 0,
    physicalMinLevel:
      distance >= z.physicalSettlements.from * s ? Infinity : z.physicalSettlements.level,
    riverMinT: RIVERS.nearMinFlowT + (RIVERS.farMinFlowT - RIVERS.nearMinFlowT) * far,
  };
}
