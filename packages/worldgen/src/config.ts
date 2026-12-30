// Parámetros del worldgen v1 (P1.1), con unidad y comentario (regla de oro 9). Los de cada tipo de
// mapa, tamaño y bioma son contenido (`@ws/content`); acá van los del proceso físico.

export const PLANET = {
  /**
   * Perímetro E-O del mundo (km): el de la Tierra. El mundo es un cilindro (D6): las celdas miden
   * lo mismo en todas las latitudes (`circumferenceKm / width` de lado).
   */
  circumferenceKm: 40_075,
  /** Segundos de un año (para pasar mm/año a m³/s). */
  secondsPerYear: 31_557_600,
} as const;

/** Escalas de ancho en celdas se dan para el mundo mediano (2048) y se escalan por `width/2048`. */
export const REFERENCE_WIDTH = 2048;

export const CLIMATE = {
  /** Temperatura media anual al nivel del mar en el ecuador (celsius). */
  equatorC: 28,
  /** Caída de temperatura del ecuador al polo (celsius) y forma de la curva (exponente). */
  poleDropC: 50,
  latitudeExponent: 1.6,
  /** Gradiente térmico vertical (celsius por km de altura). */
  lapseRateCPerKm: 6.5,
  /** Precipitación de fondo y bandas de latitud (mm_per_year; centros y anchos en grados). */
  basePrecipMm: 250,
  itczPrecipMm: 2600,
  itczWidthDeg: 18,
  midLatPrecipMm: 1000,
  midLatCenterDeg: 50,
  midLatWidthDeg: 14,
  subtropicDryMm: 100,
  subtropicCenterDeg: 27,
  subtropicWidthDeg: 8,
  /** Desde qué latitud se seca hacia los polos y cuánto (grados; fraction). */
  polarDryFromDeg: 65,
  polarDryFactor: 0.7,
  minPrecipMm: 40,
  /** Límites de las celdas de viento (grados): alisios del este, oestes, polares del este. */
  tradeWindsToDeg: 30,
  westerliesToDeg: 60,
  /** La humedad decae al avanzar sobre tierra (km de escala). */
  moistureDecayKm: 3000,
  /** Pérdida de humedad por ascenso orográfico (m de escala) y lluvia extra a barlovento (ratio). */
  orographicScaleM: 1500,
  orographicBoost: 1.5,
  /** Parte de la precipitación que no depende de la humedad advectada (fraction). */
  moistureFloor: 0.3,
  /** Suavizado N-S del campo de humedad (filas a cada lado). */
  moistureBlurRows: 3,
} as const;

export const HYDROLOGY = {
  /** Superficie más baja de tierra y lagos (m): en el mapa, todo lo que está bajo 0 es mar. */
  minSurfaceM: 1,
  /** Una depresión es un lago desde esta hondura (m) y superficie (count, celdas). */
  lakeMinDepthM: 10,
  lakeMinCells: 3,
  /** Evaporación de un lago (mm_per_year): a 0 °C, por celsius y mínima. */
  lakeEvaporationMm: 320,
  lakeEvaporationPerC: 48,
  lakeEvaporationMinMm: 200,
  /** Pasadas para encontrar los lagos cerrados (count): cada uno cambia el drenaje vecino. */
  saltPasses: 4,
  /** Coeficiente de escorrentía: base, caída por grado y límites (fraction; por celsius). */
  runoffBase: 0.5,
  runoffPerC: 0.012,
  runoffMin: 0.1,
  runoffMax: 0.6,
  /** Caudal desde el que una celda es río (m3_per_s), río que hace frontera y navegable. */
  riverMinFlow: 50,
  borderRiverFlow: 300,
  navigableFlow: 1000,
  /** Un río con más pendiente que esta tiene rápidos y no se navega (m por km). */
  navigableMaxSlope: 0.6,
  /** Llanura de inundación: caudal con que un río cubre una celda entera (m3_per_s), pendiente que la
   *  anula (m por km) y altura sobre el río a la que ya no llega el agua (m). */
  floodFullFlow: 4000,
  floodMaxSlope: 1.2,
  floodReachM: 25,
} as const;

export const PROVINCES = {
  /** Bonos de habitabilidad de una celda por río y por costa (score). */
  riverHabitability: 0.2,
  coastHabitability: 0.1,
  /** Pendiente (m por celda, mundo mediano) que anula la habitabilidad. */
  maxHabitableSlopeM: 600,
  /** Radio de exclusión de las semillas: factor sobre el radio medio y su variación por habitabilidad. */
  seedRadiusStart: 1.3,
  seedRadiusShrink: 0.9,
  seedDensityGain: 0.8,
  /** Intentos fallidos seguidos antes de achicar el radio (count). */
  seedPatience: 2000,
  /** Costos del crecimiento: por desnivel (m de escala), por altura (m desde, m de escala). */
  climbScaleM: 200,
  highlandFromM: 1500,
  highlandScaleM: 1000,
  /** Multiplicador de costo para cruzar un río que hace frontera (ratio). */
  riverCrossing: 4,
  /** Velocidad de viaje de referencia a pie con carga (km por día; M7). */
  travelKmPerDay: 25,
  /** Estrechos: agua máxima entre dos provincias (celdas) y recargo del cruce (ratio). */
  straitMaxCells: 3,
  straitCost: 2,
  /** Provincias más chicas que esto se fusionan con su vecina de frontera más larga (km2). */
  minProvinceAreaKm2: 2500,
  /** Escala de rugosidad: desnivel medio (m por celda) que da rugosidad 1. */
  ruggednessScaleM: 400,
} as const;

/** Tectónica v2 (P3.1): distancias en km, velocidades en cm por año y alturas en m. */
export const TECTONICS = {
  /** Candidatos por placa: queda el más lejano a las ya puestas (count). */
  plateCandidates: 10,
  /** Rapidez de las placas (cm_per_year): las de la Tierra van de 1 a 10. */
  speedMin: 1.5,
  speedMax: 8,
  /** Parte de la rapidez que va en girar, medida en el borde de la placa (fraction). */
  spinShare: 0.5,
  weightMin: 0.65,
  weightMax: 1.5,
  /** Ruido que tuerce los bordes de placa (km; octavas, count). */
  warpKm: 1500,
  warpWavelengthKm: 5000,
  warpOctaves: 5,
  /** Radio en que se promedia la dirección del borde (km). */
  normalRadiusKm: 200,
  /** A qué distancia del borde se mira si hay continente (km). */
  crustSampleKm: 130,
  /** Velocidad que da el perfil de referencia (cm_per_year) y tope (ratio). */
  rateReference: 6,
  rateMax: 1.5,
  /** Choque continental: cordillera y altiplano detrás (m; km). */
  collisionM: 3600,
  collisionPlateauM: 2600,
  collisionPlateauKm: 320,
  /** Subducción bajo un continente: cordillera, altiplano y fosa (m; km desde el borde). */
  cordilleraM: 3300,
  cordilleraOffsetKm: 170,
  altiplanoM: 1200,
  altiplanoOffsetKm: 380,
  trenchM: 3000,
  trenchOffsetKm: 40,
  /** Subducción entre océanos: arco de islas (m; km). */
  arcM: 5000,
  /** Altura del arco entre volcanes y en ellos (ratio): entre medio queda bajo el agua. */
  arcLow: 0.45,
  arcHigh: 1.15,
  arcOffsetKm: 170,
  /** El arco asoma por tramos: ruido (valor) desde el que empieza y llega a pleno, y su escala (km). */
  arcGateFrom: -0.08,
  arcGateTo: 0.22,
  arcGateWavelengthKm: 1300,
  /** Continente que se abre: fosa del rift y hombros (m). */
  riftM: 700,
  riftShoulderM: 700,
  riftVolcanism: 0.7,
  /** Desvío de cada perfil (km). */
  beltKm: 105,
  plateauKm: 270,
  arcKm: 75,
  trenchKm: 45,
  riftKm: 45,
  shoulderKm: 150,
  activeMarginKm: 260,
  volcanismKm: 90,
  seismicityKm: 170,
  /** Cordilleras viejas: altura (m), desvío (km), largo (radios) y curvatura (radianes por radio). */
  sutureMinM: 500,
  sutureMaxM: 1000,
  sutureKm: 130,
  sutureLength: 1.3,
  sutureTurn: 1.2,
  sutureStepKm: 40,
  sutureMinRadiusKm: 1200,
  /** Puntos calientes (count), margen polar (fraction del alto) y volcanes de la cadena (count). */
  hotspots: 7,
  hotspotMargin: 0.12,
  hotspotChainMin: 5,
  hotspotChainMax: 14,
  /** Altura del volcán sobre el fondo del mar y sobre tierra (m), ancho y paso (km). */
  hotspotSeaM: 6200,
  hotspotLandM: 1100,
  /** Hondura desde la que el volcán crece entero (m) y parte que le queda en aguas bajas (ratio). */
  hotspotFloorM: 4200,
  hotspotShallow: 0.12,
  hotspotKm: 55,
  hotspotStepKm: 290,
  hotspotJitterKm: 150,
  /** Cuánto se hunde el volcán más viejo de la cadena (fraction). */
  hotspotFade: 0.6,
  /** Volcán más bajo de una cadena recién formada (ratio del más alto). */
  hotspotPeakMin: 0.5,
  /** Ruido que corre los perfiles (km) para que no sigan el borde en paralelo. */
  reliefWarpKm: 800,
  reliefWarpWavelengthKm: 1500,
  /** Crestas sobre las cordilleras: longitud de onda (km), octavas y parte del relieve (fraction). */
  ridgeWavelengthKm: 700,
  ridgeOctaves: 5,
  ridgeShare: 0.75,
  /** Variación de altura a lo largo de una cordillera (ratio) y su longitud de onda (km). */
  alongVariation: 1.1,
  alongWavelengthKm: 2200,
  /** Interior de los continentes: altura de la costa, de la plataforma (m) y distancia de escala (km). */
  coastM: 5,
  platformM: 420,
  platformScaleKm: 600,
  /** Cuencas y mesetas del interior (m; km; octavas) y desde dónde pesan enteras (km de la costa). */
  swellM: 700,
  swellWavelengthKm: 2200,
  swellOctaves: 5,
  swellFromKm: 500,
  /** Mesetas altas del interior: altura (m) y valor del ruido desde y hasta donde crecen. */
  highPlainM: 500,
  highPlainFrom: 0.12,
  highPlainTo: 0.45,
  /** Plataforma continental: ancho en márgenes pasivos y activos (km) y profundidad de su borde (m). */
  shelfMinKm: 30,
  shelfMaxKm: 480,
  shelfActiveKm: 35,
  shelfWavelengthKm: 2600,
  /** Valores del ruido entre los que la plataforma pasa de angosta a ancha. */
  shelfNoiseFrom: -0.15,
  shelfNoiseTo: 0.4,
  /** Entrantes del borde de la plataforma: cuánto lo corren (km) y su escala (km). */
  shelfRaggedKm: 170,
  shelfRaggedWavelengthKm: 620,
  shelfEdgeM: 140,
  slopeKm: 220,
  /** Fondo oceánico: hondura de la dorsal y hundimiento con la edad (m; km hasta la edad máxima). */
  ridgeDepthM: 2600,
  subsidenceM: 2700,
  ageMaxKm: 4500,
  ridgeMinRate: 0.5,
} as const;

/** Corteza continental (P3.1). */
export const CRUST = {
  /** Franja en que puede caer el centro de un continente (fraction del alto). */
  centerMinY: 0.2,
  centerMaxY: 0.8,
  /** Cuánto se corre el continente hacia donde deriva su placa (fraction del radio de placa). */
  leadShare: 0.75,
  /** Cuánto se separan los continentes agrupados (ratio de la distancia entre placas). */
  clusterPull: 0.55,
  /** Lóbulos por continente (count), corrimiento y tamaño (fraction del radio) y alcance (ratio). */
  lobes: 6,
  lobeOffsetMin: 0.45,
  lobeOffsetMax: 1.15,
  lobeSizeMin: 0.35,
  lobeSizeMax: 0.8,
  lobeReach: 1.35,
  /** Alargamiento máximo de un lóbulo (ratio entre ejes). */
  lobeStretch: 2.4,
  /** Donde los lóbulos se enciman, la corteza satura en este valor (unidades de corteza). */
  lobeCap: 0.85,
  /** Ruido que tuerce los continentes (km; octavas). */
  warpKm: 1700,
  warpWavelengthKm: 3600,
  warpOctaves: 5,
  /** Ruido de la costa: longitud de onda (km), octavas y atenuación (ratio). */
  coastWavelengthKm: 3200,
  coastOctaves: 7,
  coastGain: 0.6,
  /** Hundimiento polar de la corteza (unidades de corteza) y desde qué latitud (fraction de 90°). */
  polarSink: 0.8,
  polarSinkFrom: 0.66,
  /** Contenedores del histograma para el nivel de la costa (count). */
  levelBins: 65_536,
} as const;

/** Erosión v2 (P3.2). La historia entera del mundo es tiempo 1. */
export const EROSION = {
  /** Cada cuántas iteraciones se recalcula la red de drenaje (count): entre medio cambia poco. */
  rerouteEvery: 3,
  /** Media resolución y resolución completa: iteraciones (count) y parte de la historia (fraction). */
  coarse: { iterations: 39, time: 0.8 },
  fine: { iterations: 12, time: 0.2 },
  /** Lo que sube durante la historia, sobre el relieve inicial: montañas, interior y rifts (ratio). */
  upliftShare: 1,
  reboundShare: 0.5,
  riftShare: 0.8,
  /** Pasadas de derrumbe de laderas (count). */
  coarseSlopePasses: 6,
  fineSlopePasses: 4,
  /** Cavado por unidad de tiempo: ×√(cuenca en km2) ÷ (paso en km) da la fracción del desnivel. */
  erodibility: 2.6,
  /** Pendiente de equilibrio de un río (m por km) con cuenca de 1 km2; baja con √cuenca. */
  gradedSlope: 26,
  /** Cuánto se desvía un río de la mayor pendiente (ratio): evita tramos rectos en laderas parejas. */
  wander: 0.45,
  /** Lo mismo en una llanura sin pendiente (m por unidad de desvío). */
  flatWanderM: 40,
  /** Parte del sedimento que un lago retiene (fraction). */
  lakeTrap: 0.2,
  /** Talud máximo de las laderas (m por km) y parte del exceso que cae por pasada (fraction). */
  talusMPerKm: 60,
  talusRate: 0.2,
} as const;

/** Relieve v2 (P3.1–P3.2): del terreno erosionado al mapa final. */
export const TERRAIN = {
  /** Un cuerpo de agua bajo el nivel del mar es mar desde esta superficie (km2); si no, depresión. */
  minSeaKm2: 350_000,
  /** Contenedores del histograma para el nivel del mar (count). */
  levelBins: 65_536,
  /** Tope suave de la altura: desde dónde se comprime y a qué tiende (m). */
  softCapFromM: 3500,
  softCapM: 8000,
  /** Tierra alta (m) y parte de la tierra que ocupa, sorteada por mundo (fraction). */
  highlandM: 2000,
  highlandMin: 0.09,
  highlandMax: 0.15,
  /** Estiramiento de las alturas: desde dónde (m), márgenes (ratio) y pasos de la búsqueda (count). */
  stretchFromM: 900,
  stretchMin: 0.5,
  stretchMax: 2.2,
  stretchSteps: 10,
  /** Subtrópicos secos: centro y ancho (grados) y cuánto baja la lluvia (fraction). */
  dryLatitude: 26,
  dryWidth: 9,
  dryDrop: 0.85,
  /** Detalle a resolución completa (m; km; octavas; ratio) y cuánto crece con la altura (m por m). */
  detailM: 20,
  detailSlope: 0.16,
  detailMaxM: 3000,
  detailWavelengthKm: 470,
  detailOctaves: 5,
  /** Cuenca (km2) en la que el detalle pesa la mitad: los valles grandes quedan abiertos. */
  detailCalmKm2: 12_000,
  detailGain: 0.6,
  /** Deltas: parte del sedimento (fraction), volumen mínimo (km3), alcance (km) y llanura (m; m por km). */
  deltaShare: 0.004,
  deltaMinKm3: 120,
  deltaMaxKm: 420,
  deltaTopM: 8,
  deltaSlopeMPerKm: 0.03,
  /** Cubetas glaciares: latitud desde la que hay y a pleno (grados), alturas (m), escala (km) y hondura (m). */
  glacialFromLat: 48,
  glacialFullLat: 60,
  glacialMinM: 15,
  glacialMaxM: 900,
  glacialWavelengthKm: 260,
  glacialThreshold: 0.52,
  glacialDepthM: 90,
  /** Masas de tierra más chicas que esto se hunden (count, celdas): evita islotes de una celda. */
  minLandmassCells: 4,
  sunkenDepthM: -20,
} as const;
