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

/** Lo que cambian la temperatura (celsius) y la lluvia (ratio) con su parámetro en ±1 (P3.11). */
export const CLIMATE_SWING = { temperatureC: 5, rainfall: 0.4 } as const;

/**
 * Clima v2 (P3.3). Se calcula en una grilla propia y en tres momentos: los dos solsticios y el
 * equinoccio, que vale por dos estaciones. Los valores salen de ajustar el modelo sobre el relieve
 * real de la Tierra contra la lluvia medida (D78; `ws earth`).
 */
export const CLIMATE = {
  /** Ancho de la grilla del clima (celdas de ≈ 78 km); el alto es la mitad. */
  gridWidth: 512,
  /** Temperatura media anual al nivel del mar en el ecuador (celsius). */
  equatorC: 28.5,
  /** Caída de temperatura del ecuador al polo (celsius) y forma de la curva (exponente). */
  poleDropC: 42,
  latitudeExponent: 1.48,
  /** Gradiente térmico vertical (celsius por km de altura). */
  lapseRateCPerKm: 6.5,
  /** Semiamplitud anual (celsius) en el polo: en el mar y lo que suma el interior continental. */
  seaAmplitudeC: 8.4,
  landAmplitudeC: 29.7,
  landAmplitudeExponent: 2.18,
  /** Media anual del interior continental contra la costa (celsius): trópicos y polos. */
  interiorWarmC: 7,
  interiorColdC: 13.1,
  /** Días que tarda el aire en tomar el carácter de la tierra y del mar que pisa. */
  landDays: 30,
  seaDays: 0.3,
  /** Mezcla por tormentas al llevar calor, contra la de la humedad (ratio). */
  heatEddyShare: 0.06,

  /** Corrientes: enfrían o entibian las costas (celsius), con alcance mar adentro (km). */
  currentC: 1.5,
  currentReachKm: 4000,
  currentSpreadKm: 400,

  /** Presión (hPa) por latitud: baja ecuatorial, alta subtropical, baja subpolar, alta polar. */
  equatorLowHpa: 1,
  subtropicHighHpa: 1.7,
  subpolarLowHpa: 22,
  subtropicDeg: 36,
  subpolarDeg: 71.8,
  bandWidthDeg: 16,
  /** Corrimiento de las bandas con las estaciones (grados). */
  bandShiftDeg: 5.3,
  /** Presión por grado de diferencia entre la tierra y el mar de su latitud (hPa por celsius). */
  thermalHpaPerC: 0.89,
  thermalBlurKm: 900,
  /** Roce del aire con la superficie (1/s) y viento de la capa húmeda sobre el del suelo (ratio). */
  frictionPerS: 3.2e-5,
  windScale: 1.86,
  maxWindMs: 14,

  /** Agua que cabe en la columna de aire a 0 celsius (mm) y cuánto crece por grado (1/celsius). */
  columnMm: 12.9,
  columnPerC: 0.067,
  /** Evaporación del mar (1/día) y parte de la lluvia que la tierra devuelve al aire (fraction). */
  seaEvaporationPerDay: 0.22,
  recycling: 0.96,
  /** Temperaturas entre las que la vegetación empieza a transpirar y lo hace del todo (celsius). */
  recyclingFromC: 2.9,
  recyclingToC: 14.9,
  /** Humedad del aire (fraction de la que cabe) desde la que la tierra devuelve todo lo que puede. */
  recyclingHumidity: 0.29,
  /** Mezcla por tormentas (km2/día): fondo y extra en las latitudes medias. */
  eddyKm2PerDay: 3000,
  stormEddyKm2PerDay: 250_000,
  /** Mezcla de la convección tropical (km2/día) y ancho de su franja (grados). */
  tropicEddyKm2PerDay: 563_000,
  tropicWidthDeg: 8.8,
  stormDeg: 53.5,
  stormWidthDeg: 19.7,
  /** Cuánto más fuertes son las tormentas en invierno que en primavera (ratio). */
  stormWinter: 0.28,
  /** Aire que baja en los subtrópicos y frena la lluvia: latitud y ancho (grados). */
  sinkingDeg: 29,
  sinkingWidthDeg: 5.6,
  /** Aire seco de altura que mezcla al bajar (1/día): se lleva el agua sin llover. */
  sinkingDryPerDay: 0.25,
  /** Freno de la lluvia sobre agua fría: el aire no sube (e-folds con la anomalía máxima). */
  inversion: 3.2,
  /** Es más fuerte junto a las corrientes frías y más débil junto a las cálidas (ratio). */
  sinkingByCurrent: 1.5,
  /** Lluvia por día como parte del agua del aire (1/día): fondo y tormentas. */
  rainPerDay: 0.086,
  stormRainPerDay: 0.295,
  /** Cuánto suma la convergencia del viento y resta la divergencia (ratio); piso (ratio del fondo). */
  convergence: 0.42,
  minRainShare: 0.23,
  /** Metros de subida que exprimen el aire (m de escala). */
  orographicScaleM: 20_000,
  /** Multigrilla de la humedad: ancho más grueso (celdas) y vueltas allí y en cada nivel (count). */
  coarsestWidth: 128,
  coarsestRounds: 16,
  moistureRounds: 3,
  /** Barridos para llevar el carácter del mar tierra adentro (count). */
  interiorSweeps: 32,

  /** Relieve fino, bajo la grilla del clima: efecto de la ladera (ratio por m/km) y tope (ratio). */
  slopeRain: 0.03,
  slopeRainMax: 0.5,
  minPrecipMm: 5,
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
  /** Pendiente con la que siempre hay piedra a la vista (m por km). */
  stoneSlope: 15,
  /** Bonos de habitabilidad de una celda por río y por costa (score). */
  riverHabitability: 0.2,
  coastHabitability: 0.1,
  /** Pendiente (m por celda, mundo mediano) que anula la habitabilidad. */
  maxHabitableSlopeM: 600,
  /**
   * Tamaño (P3.10): densidad de provincias en tierra vacía sobre la de la más poblada (ratio) y
   * habitabilidad desde la que ya no crece (score).
   */
  emptyDensity: 0.25,
  crowdedHabitability: 0.7,
  /** Radio de los alrededores con los que se compara una celda (km, desvío). */
  surroundingsKm: 60,
  /**
   * Fronteras: costo extra del crecimiento, en km de llano, por metro que una cresta sobresale de
   * sus alrededores (km, desvío) y por cruzar un río que hace frontera (con 400 lo es en ≈60 % de
   * su curso; con 150, en ≈35 %).
   */
  ridgeWidthKm: 25,
  ridgeKmPerM: 2,
  /** Lo que puede sobresalir una celda para recibir una semilla de entrada (m). */
  ridgeSeedMaxM: 50,
  riverKm: 400,
  /** Velocidad de viaje de referencia a pie con carga (km por día; M7). */
  travelKmPerDay: 25,
  /**
   * Estrechos: agua máxima (km) y recargo del cruce (ratio). 100 km es lo que se cruzaba a remo en
   * la prehistoria: el paso a Australia pedía ≈ 90.
   */
  straitMaxKm: 100,
  straitCost: 2,
  /**
   * Islas: tamaño desde el que una vale por sí sola (fraction de la provincia media) y agua máxima
   * dentro de un archipiélago (km).
   */
  minIslandShare: 0.1,
  archipelagoKm: 400,
  /** Asiento: habitabilidad que se resigna por acercarse un radio de provincia al centro (score). */
  seatCentrality: 0.5,
  /** Provincias más chicas que esto se fusionan con su vecina de frontera más larga (km2). */
  minProvinceAreaKm2: 2500,
  /** Escala de rugosidad: desnivel medio (m por celda) que da rugosidad 1. */
  ruggednessScaleM: 400,
} as const;

/**
 * Final de la glaciación (P3.9, D75). El nivel del mar va en línea recta entre estos puntos. Hacia
 * el 10.000 a.C. estaba entre −55 y −62 m (Bard 2010); subió en promedio ≈12 m por milenio, más
 * lento en el frío del Dryas Reciente (≈10.500–9.500 a.C.) y cada vez menos desde el 6200 a.C.
 * (Lambeck 2014). Los puntos aproximan esos ritmos; el último tiene que ser 0.
 */
export const DEGLACIATION = {
  /** [year, m respecto del nivel de hoy]. */
  seaLevel: [
    [-12_000, -80],
    [-10_500, -62],
    [-9500, -55],
    [-6200, -10],
    [-4000, -3],
    [-500, 0],
  ],
  /** Llanura pegada a la costa de hoy que se suma a su provincia (km): la mitad de un estrecho. */
  beltKm: 50,
  /**
   * Una provincia inundable tiene al menos este tamaño (fraction de la provincia media) y llega al
   * menos hasta esta distancia de la costa de hoy (km); si no, también es franja. No se les pide a
   * las que son un puente.
   */
  minShare: 0.25,
  minReachKm: 150,
  /** Parte de su tierra (fraction) que tiene que cubrir el mar para que se pierda. */
  floodedShare: 0.5,
  /**
   * Hielo continental: verano con el que se derrite todo (celsius), cuánto más frío era al empezar
   * en el ecuador y en los polos (celsius), y lluvia (mm_per_year) desde la que se forma y con la
   * que se forma del todo.
   */
  iceSummerC: 1,
  equatorCoolingC: 4,
  poleCoolingC: 17,
  iceFromMm: 150,
  iceFullMm: 500,
} as const;

/** Zonas marítimas v2 (P3.10). */
export const SEAS = {
  /** Aguas costeras: hasta esta distancia de tierra (km); un navegante sin brújula no se alejaba más. */
  coastalKm: 200,
  /** Superficie de una zona de océano abierto sobre la de una costera (ratio). */
  openSize: 15,
  /** Se siembra una de cada tantas celdas por eje (count): alcanza de sobra para estos tamaños. */
  seedStep: 2,
  /** Las zonas más chicas se suman a su vecina de límite más largo (km2). */
  minZoneKm2: 100_000,
} as const;

/** Lugares con nombre (P3.10): qué cuenta como océano, mar, cordillera o río. */
export const PLACES = {
  /** Ancho de las grillas donde se buscan (celdas): no hace falta más detalle. */
  oceanGridWidth: 256,
  rangeGridWidth: 512,
  /** Un mar tiene al menos esta parte de tierra (fraction) en sus alrededores (km, desvío). */
  enclosureKm: 500,
  enclosedShare: 0.4,
  /** Tamaño típico y mínimo de un mar, un océano y una cordillera (km2). */
  seaKm2: 2_500_000,
  minSeaKm2: 300_000,
  oceanKm2: 100_000_000,
  minOceanKm2: 10_000_000,
  rangeKm2: 900_000,
  minRangeKm2: 80_000,
  /** Una cordillera pasa esta altura media (m) y viene de un choque de placas (score). */
  rangeFromM: 1200,
  rangeUplift: 0.35,
  /** Un río con nombre propio mide al menos esto (km). */
  minRiverKm: 800,
  /** Idiomas inventados: uno cada tantas provincias (count). */
  provincesPerLanguage: 45,
  /** Largo máximo de un nombre (letras) e intentos para que no se repita (count). */
  maxNameLetters: 10,
  nameAttempts: 40,
} as const;

/** Tectónica v2 (P3.1): distancias en km, velocidades en cm por año y alturas en m. */
/** Biomas v2 (P3.4). */
export const BIOME = {
  /** Ruido que rompe las fronteras: longitud de onda (km), octavas (count) y atenuación (ratio). */
  noiseKm: 2600,
  noiseOctaves: 7,
  noiseGain: 0.62,
  /** Su amplitud en temperatura (celsius) y en el logaritmo de la lluvia (e-folds). */
  noiseC: 11,
  noiseRain: 1,
  /** Vegetación: cuánto tapa la aridez (1/ratio) y calor de verano en que crece (celsius). */
  vegetationByAridity: 1.1,
  growthFromC: 3,
  growthToC: 18,
} as const;

/** Especies silvestres (P3.8). */
export const SPECIES = {
  /** Tierra conectada desde la que hay fauna y flora propias (km2). */
  minContinentKm2: 3_000_000,
  /** Parte de la provincia con su clima que le alcanza para vivir ahí (fraction). */
  minShare: 0.2,
  /** Cuánto más cuesta cruzar tierra de otro clima (ratio de distancia). */
  hostileCost: 5,
  /** Continentes pobres en grandes mamíferos: probabilidad (fraction) y qué chance queda de que uno
   *  aparezca ahí (fraction), como la llama en Sudamérica. */
  poorChance: 0.4,
  poorShare: 0.05,
  /** Chance de que otro foco de la misma especie caiga en un continente que ya la tiene (ratio). */
  sameLandShare: 0.2,
} as const;

/** Yacimientos (P3.7). */
export const DEPOSITS = {
  /** Lado del bloque donde se sortea un punto (km): a lo sumo un yacimiento por origen. */
  blockKm: 80,
  /** Ancho real de una costa o un río como lugar de yacimientos (km). */
  lineKm: 20,
  /** Franjas ricas y pobres: ancho de la grilla (count), escala (km), octavas (count), valores del ruido
   *  entre los que crece y riqueza máxima (ratio). */
  clusterWidth: 256,
  clusterKm: 5000,
  clusterOctaves: 3,
  clusterFrom: 0.15,
  clusterTo: 0.3,
  clusterPeak: 7,
  /** Placeres: cuánto de cordillera alcanza para que el río traiga metal (fraction). */
  placerRange: 0.2,
  /** Sal de cuenca seca: aridez entre la que se apaga (ratio) y parte que queda sin cuenca (fraction). */
  evaporiteDry: 0.3,
  evaporiteWet: 0.7,
  evaporiteFlat: 0.25,
  /** Salinas: aridez entre la que se apagan (ratio) y calor que piden (celsius). */
  saltCoastDry: 0.7,
  saltCoastWet: 2,
  saltCoastFromC: 8,
  saltCoastToC: 16,
  /** Pendiente que deja a la vista toda la veta (m por km). */
  exposedSlope: 25,
} as const;

/** Suelos (P3.6). */
export const SOIL = {
  /** Latitud desde la que pasó el hielo y desde la que tapó todo (grados): suelos nuevos. */
  iceFromLat: 50,
  iceFullLat: 60,
  /** Cuánto renuevan la superficie una cordillera vieja y una cuenca (fraction). */
  oldOrogenRenewal: 0.6,
  basinRenewal: 0.6,
  /** Polvo del borde de los hielos: fuerza (fraction), franja (grados) y altura máxima (m). */
  outwash: 0.75,
  outwashFromLat: 40,
  outwashFullLat: 50,
  outwashToLat: 62,
  outwashMaxM: 500,
  /** Lóbulos del borde del hielo: ancho (km), octavas (count) y avance (grados por unidad de ruido). */
  iceLobeKm: 2400,
  iceLobeOctaves: 4,
  iceLobeDeg: 22,
  /** Días que el polvo queda en el aire, mezcla (km2 por día) y vueltas del transporte (count). */
  dustDays: 2,
  dustEddyKm2PerDay: 60_000,
  dustRounds: 4,
  /** Polvo en el aire que cuenta como 1 (fraction del que habría sobre un desierto infinito). */
  dustFull: 0.1,
  /** Vegetación (score [0, 255]) que frena todo el polvo. */
  dustTrapVegetation: 110,
  /** Lavado por lluvia cálida: aridez (ratio) y temperatura (celsius) en que crece, y pérdida (fraction). */
  leachFromAridity: 1,
  leachToAridity: 2.6,
  leachFromC: 12,
  leachToC: 24,
  leachLoss: 0.45,
  /** Manchas de tierra mejor y peor: escala (km), octavas (count) y fuerza (ratio por unidad de ruido). */
  patchKm: 700,
  patchOctaves: 4,
  patchShare: 0.9,
  /** Parte cultivable de una llanura de inundación (fraction) y calor de verano que necesita (celsius). */
  floodArable: 0.6,
  growFromC: 8,
  growToC: 16,
  /** Siempre queda monte, camino o piedra (fraction). */
  maxArable: 0.85,
} as const;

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
  /** Altura (m) desde la que un perfil cuenta entero como cordillera joven o vieja. */
  orogenFullM: 1800,
  oldOrogenFullM: 450,
  /** Cuenca al pie de una cordillera: ancho (km) y altura media de los alrededores que la llena (m). */
  forelandKm: 380,
  forelandFullM: 420,
  /** Cuenca del interior: valor del ruido (con signo cambiado) desde y hasta donde crece; en la plataforma (ratio). */
  sagFrom: 0.05,
  sagTo: 0.25,
  sagShelf: 0.7,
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
  centerMinY: 0.12,
  centerMaxY: 0.88,
  /** Cuánto se corre el continente hacia donde deriva su placa (fraction del radio de placa). */
  leadShare: 0.75,
  /** Cuánto se separan los continentes agrupados (ratio de la distancia entre placas). */
  clusterPull: 0.55,
  /**
   * Anillo de continentes: semiejes este-oeste y norte-sur (km), cuánto se corre cada uno (ratio del
   * paso) y mar del centro: tamaño sobre el anillo (ratio) y cuánto hunde la corteza (unidades).
   */
  ringLongKm: 8800,
  ringShortKm: 5200,
  ringJitter: 0.3,
  ringSeaMin: 0.45,
  ringSeaMax: 0.65,
  ringSeaDepth: 1.6,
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
  /**
   * Hundimiento polar de la corteza (unidades de corteza) y desde qué latitud (fraction de 90°):
   * deja mar en el borde del mapa y ≈ 9–22 % de la tierra más allá de los 60° (la Tierra, ≈ 18 %).
   */
  polarSink: 1,
  polarSinkFrom: 0.84,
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

/**
 * Edad del relieve (P3.11): por cuánto se multiplica cada cosa en un mundo recién formado y en uno
 * gastado (ratio). Con la edad media (0,5) todo vale 1.
 */
export const AGE = {
  /** Parte de la tierra por encima de `highlandM`. */
  highland: { young: 1.3, old: 0.6 },
  /** Lo que suben las montañas mientras los ríos las cavan. */
  uplift: { young: 1.3, old: 0.5 },
  /** Cuánto cavan los ríos. */
  carving: { young: 0.5, old: 1.8 },
  /** Cuánto lavó la lluvia los suelos. */
  leaching: { young: 0.5, old: 1.5 },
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
