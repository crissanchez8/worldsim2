// Cuándo y con qué tamaño se rotula el mapa (D79, D102). Los estilos son tokens (`MAP_LABEL`).
import type { FitOptions } from './place';

/** Detalle del mapa: de lejos hay pocos nombres y grandes; de cerca, más. */
export type Detail = 'far' | 'mid' | 'near';

/** Distancias de cámara (celdas, mundo mediano) desde las que el detalle es "de lejos" y "medio". */
export const DETAIL_FROM = { far: 340, mid: 160 } as const;

const degrees = (value: number) => (value * Math.PI) / 180;

/** Región que se rotula: lado = raíz de su área en px. */
export const POLITY = {
  min: 11,
  /** Cuerpo máximo (px) y cuántas veces entra en el lado de la región. */
  max: { far: 26, mid: 34, near: 34 },
  perSide: 7.5,
  fit: { spread: 0.7, tilt: degrees(55), overflow: 0.1 },
} as const;

export const OCEAN_FIT: FitOptions = {
  min: 13,
  max: 24,
  spread: 0.9,
  tilt: degrees(40),
  overflow: 0,
};
export const SEA_FIT: FitOptions = { ...OCEAN_FIT, max: 19, spread: 0.4 };
/** El nombre de un mar se busca alrededor de su parte más abierta: radio sobre el lado y extremos (px). */
export const SEA_REACH = { share: 0.62, min: 60, max: 420, flatness: 1.5 } as const;

export const RANGE = {
  /** Tierra que cuenta como la cordillera, y la que el rótulo puede pisar (m). */
  fromM: 1100,
  insideM: 700,
  /** Radio alrededor de su centro, sobre la raíz de su área (ratio). */
  reach: 1.1,
  max: { far: 16, mid: 22, near: 22 },
  fit: { min: 13, spread: 0.25, tilt: degrees(75), overflow: 0.25 },
} as const;

export const RIVER = {
  /** Caudal en el medio del curso para llevar nombre, y hasta dónde se sigue (m3_per_s). */
  named: { far: 2600, mid: 900, near: 300 },
  course: { far: 1100, mid: 300, near: 100 },
  /** Celdas que se siguen hacia cada lado del punto del río (count). */
  reach: 90,
  /** Recta sobre curso: un tramo más torcido no lleva nombre (ratio). */
  straight: 0.93,
  /** Pendiente máxima del tramo (ratio). */
  steep: 1.6,
  /** Cuánto se separa del cauce (em). */
  lift: 0.62,
  /** Lugar que pide, sobre el ancho del texto (ratio). */
  room: 1.05,
} as const;

export const TOWN = {
  /** Aire alrededor de una capital (hasta ubicar su nombre) y de los demás símbolos (px). */
  capitalRadius: 15,
  radius: 6,
  /** Del centro del símbolo al nombre (px). */
  capitalGap: 9,
  gap: 8,
  /** Nivel desde el que una ciudad lleva nombre. */
  named: { far: Infinity, mid: 2, near: 1 },
} as const;

/** Muestreo de la vista: un punto cada tantos px, y cuántos puntos como mucho (count). */
export const SURVEY = {
  stepPx: 6,
  maxSamples: 30_000,
  rowsPerTurn: 6,
  /** Con más muestras que estas, el eje de una región se busca con una de cada cuatro (count). */
  coarseFrom: 2500,
} as const;
/** Una región más chica que esto no se rotula (px2). */
export const MIN_REGION_PX2 = 500;
/** Aire hasta los bordes de la vista y los paneles (px). */
export const MARGIN_PX = 6;

/**
 * Un rótulo se queda donde está mientras entre: cuánto puede cambiar su escala y cuánto puede crecer su
 * región (ratio). Para quedarse se le pide menos que para llegar, así no salta cuando el mapa se corre
 * unos píxeles: parte del aire (fraction), y una punta puede asomar de la región.
 */
export const KEEP = { scale: 1.15, region: 1.4, air: 0.75 } as const;

export const LAYER = {
  /** La cámara está quieta si no se movió en este tiempo (ms). */
  settledMs: 120,
  /** Con la cámara en movimiento o la historia corriendo, cada cuánto se recalcula (ms). */
  everyMs: 600,
  /** Trabajo por cuadro (ms). */
  budgetMs: 4,
  fadeMs: 200,
  /** Nombres que se trazan por cuadro: trazar letras es lo que más le cuesta a la placa (count). */
  imagesPerFrame: 2,
  /** Cada cuánto se mira dónde están los paneles (ms). */
  coversMs: 250,
} as const;
