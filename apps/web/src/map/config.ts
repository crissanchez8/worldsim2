// Parámetros del mapa v1 (P1.2), con unidad. Unidad de mundo = 1 celda del ráster; la celda x
// tiene su centro en X = x (y lo mismo en Z con las filas, fila 0 = polo norte).
//
// Las distancias de cámara se dan para el mundo mediano (2048 celdas de ancho) y se escalan con
// el ancho (`scaleForWidth`): el mundo chico se ve con el mismo encuadre.
//
// Los colores, opacidades y grosores del dibujo son tokens del Design System (`style.ts`). La
// exageración vertical es provisoria hasta la inmersión visual (P12).

/** Ancho de referencia (celdas) de las distancias de cámara. */
export const REFERENCE_WIDTH = 2048;

export function scaleForWidth(width: number): number {
  return width / REFERENCE_WIDTH;
}

/** Lado de un chunk, en celdas. Divide a todos los anchos y altos de `WorldSizes`. */
export const CHUNK_SIZE = 128;
/** Pasos de muestreo por nivel de LOD, en celdas (LOD 0 = resolución completa). */
export const LOD_STEPS = [1, 2, 4, 8, 16] as const;
/** Distancia cámara-chunk (celdas, mundo mediano) desde la que se baja de LOD; se duplica por nivel. */
export const LOD_BASE_DISTANCE = 160;
/** Profundidad de los faldones que tapan las grietas entre LODs (celdas; ≥ relieve exagerado visible). */
export const SKIRT_DEPTH = 12;

/** Exageración vertical por defecto (adimensional): con celdas de ~20 km el relieve real no se ve. */
export const DEFAULT_VERTICAL_EXAGGERATION = 30;
/** Rango aceptado de `?exaggeration=` (adimensional). */
export const VERTICAL_EXAGGERATION_RANGE = [0, 100] as const;
/** Exageración extra SOLO del sombreado, sobre la vertical (adimensional). */
export const SHADING_EXAGGERATION = 3;
/** Elevación máxima posible de la tierra (m; `RELIEF.maxLandM` del worldgen): esfera envolvente. */
export const MAX_LAND_M = 6500;
/** Profundidad máxima del océano (m; `RELIEF.maxDepthM` del worldgen): escala del color del agua. */
export const MAX_DEPTH_M = 6000;

/** Cámara (celdas, mundo mediano). */
export const CAMERA = {
  /** Campo de visión vertical (grados). */
  fovDeg: 45,
  /** Distancia cámara-objetivo mínima y máxima. */
  minDistance: 25,
  maxDistance: 600,
  /** Distancia inicial. */
  startDistance: 480,
  /**
   * Plano lejano: < medio mundo (1024). Cada chunk existe una sola vez y se reposiciona en la copia
   * más cercana; lo que está a más de medio mundo no existe.
   */
  far: 1000,
  near: 0.5,
  /** Inclinación sobre el horizonte (rad): de cerca oblicua, de lejos casi cenital (atlas). */
  pitchNear: 0.62,
  pitchFar: 1.32,
} as const;

/**
 * Zoom semántico v0 (celdas, mundo mediano): de lejos plano coloreado, de cerca relieve.
 * `relief` = 1 por debajo de `reliefFullDistance` y 0 por encima de `reliefFlatDistance`.
 */
export const SEMANTIC_ZOOM = {
  reliefFullDistance: 160,
  reliefFlatDistance: 420,
  /** Sombreado que queda con el mapa plano (fraction del de cerca). */
  flatShading: 0.35,
  /** Las fronteras de provincia (no políticas) se desvanecen entre estas distancias. */
  provinceBordersFull: 180,
  provinceBordersHidden: 340,
  /**
   * Generalización de asentamientos: desde esta distancia, solo los de este nivel o más (la
   * capital, siempre). De mayor a menor distancia; más cerca que la última, se ven todos.
   */
  settlementMinLevel: [
    [400, 3],
    [220, 2],
    [110, 1],
  ],
  /** En los modos físicos: desde qué distancia no se dibuja ninguno, y más cerca, desde qué nivel. */
  physicalSettlements: { from: 340, level: 2 },
} as const;

/** Ríos: líneas con ancho por caudal, siguiendo `flowDir` (D8). */
export const RIVERS = {
  /** Caudal mínimo para dibujar (m3_per_s; = `HYDROLOGY.riverMinFlow` del worldgen). */
  minFlow: 50,
  /** Caudal con el que el ancho llega al máximo (m3_per_s; el Amazonas ronda 200.000). */
  maxFlow: 150_000,
  /** Ancho en pantalla del río más chico y del más grande (px). */
  minWidthPx: 1,
  maxWidthPx: 4.5,
  /** Ancho máximo en el mundo (celdas): de muy cerca no se vuelven bandas. */
  maxWidthCells: 0.6,
  /** Iteraciones de Chaikin sobre el trazado D8 (count): menos serrucho de 45°. */
  smoothing: 1,
  /**
   * Caudal relativo mínimo (0–1, escala log) de los ríos que se dibujan de cerca y de lejos:
   * generalización cartográfica.
   */
  nearMinFlowT: 0.3,
  farMinFlowT: 0.4,
  /** Altura sobre el terreno (celdas) y sesgo de profundidad: no se pelean con el terreno. */
  liftCells: 0.04,
} as const;

/** Batallas en el mapa. */
export const BATTLES = {
  /** Años que una batalla queda dibujada; se va desvaneciendo. */
  windowYears: 12,
  /** Cuánto se corre hacia arriba del centro de la provincia (px): no tapa al asentamiento. */
  offsetPx: 13,
} as const;

/** Luz (adimensional, sobre el albedo lineal). Dirección desde el terreno hacia el sol. */
export const LIGHT = {
  sun: [-0.5, 0.75, -0.35],
  ambient: 0.4,
  sunIntensity: 0.8,
} as const;

/** Medición: cuadros de calentamiento antes de poder medir y duración del recorrido (s). */
export const MEASURE = {
  warmupFrames: 90,
  tourSeconds: 60,
  /** Ventana después del primer cuadro en la que se registran tirones (s): congelamientos de la carga. */
  settleSeconds: 5,
} as const;
