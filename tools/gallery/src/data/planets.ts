// Maqueta del checkpoint 3 (P3.12): planetas listos de "Crear" y la génesis, con imágenes y tiempos
// reales del motor 0.8.0. Los textos pasan a i18n cuando se cablee.

export interface Knobs {
  readonly mapType: string;
  /** Fracción del planeta que no es mar. */
  readonly land: number;
  /** Paso de la edad del relieve, de 0 (recién levantadas) a 4 (muy gastadas). */
  readonly age: number;
  /** Diferencia con la Tierra (°C). */
  readonly temperature: number;
  /** Diferencia con la lluvia que daría ese clima (%). */
  readonly rainfall: number;
}

export interface Planet extends Knobs {
  readonly key: string;
  readonly label: string;
  readonly note: string;
  readonly image: string;
}

export const MAP_TYPES = [
  { value: 'continents', label: 'Continentes', land: 0.3 },
  { value: 'pangaea', label: 'Pangea', land: 0.3 },
  { value: 'archipelago', label: 'Archipiélago', land: 0.2 },
  { value: 'smallContinents', label: 'Continentes chicos', land: 0.27 },
  { value: 'inlandSea', label: 'Mar interior', land: 0.35 },
  { value: 'fractal', label: 'Costas fractales', land: 0.3 },
] as const;

export const AGES = [
  'Recién levantadas',
  'Jóvenes',
  'Como las de la Tierra',
  'Viejas',
  'Muy gastadas',
] as const;

/** Edad del relieve de la Tierra. */
const EARTH = { age: 2, temperature: 0, rainfall: 0 } as const;

export const PLANETS: readonly Planet[] = [
  {
    ...EARTH,
    key: 'earth',
    label: 'Como la Tierra',
    note: 'Continentes grandes separados por océanos.',
    mapType: 'continents',
    land: 0.3,
    image: 'c1',
  },
  {
    ...EARTH,
    key: 'pangaea',
    label: 'Pangea joven',
    note: 'Un solo continente, con montañas altas y el centro seco.',
    mapType: 'pangaea',
    land: 0.3,
    age: 1,
    image: 'pangaea',
  },
  {
    ...EARTH,
    key: 'islands',
    label: 'Islas cálidas',
    note: 'Archipiélagos con 2 °C más y 20 % más de lluvia.',
    mapType: 'archipelago',
    land: 0.2,
    temperature: 2,
    rainfall: 20,
    image: 'islands',
  },
  {
    ...EARTH,
    key: 'inland',
    label: 'Mar interior',
    note: 'Un mar en el medio y costas enfrentadas.',
    mapType: 'inlandSea',
    land: 0.35,
    image: 'inland',
  },
  {
    ...EARTH,
    key: 'ice',
    label: 'Era de hielo',
    note: 'Costas muy recortadas y 3 °C menos.',
    mapType: 'fractal',
    land: 0.3,
    temperature: -3,
    image: 'ice',
  },
  {
    ...EARTH,
    key: 'old',
    label: 'Mundo viejo',
    note: 'Continentes chicos, montañas gastadas y 10 % menos de lluvia.',
    mapType: 'smallContinents',
    land: 0.27,
    age: 4,
    rainfall: -10,
    image: 'old',
  },
];

export type GenesisLegend = 'plates' | 'height' | 'rain' | 'biome' | 'fertility' | null;

export interface Act {
  readonly title: string;
  readonly text: string;
  readonly legend: GenesisLegend;
}

export const ACTS = {
  plates: {
    title: 'Las placas empujan los continentes',
    text: 'Donde chocan van a crecer montañas. Donde se separan se abre el mar.',
    legend: 'plates',
  },
  mountains: {
    title: 'Se levantan las montañas',
    text: 'Las más altas nacen donde chocaron dos placas.',
    legend: 'height',
  },
  erosion: {
    title: 'El agua gasta el relieve',
    text: 'Los ríos cavan los valles y llevan la tierra hacia la costa.',
    legend: 'height',
  },
  climate: {
    title: 'Soplan los vientos y llueve',
    text: 'La ladera que mira al viento se lleva la lluvia. Del otro lado queda seco.',
    legend: 'rain',
  },
  rivers: {
    title: 'Los ríos encuentran el mar',
    text: 'La lluvia se junta cuesta abajo. Donde no tiene salida, queda un lago.',
    legend: 'height',
  },
  biomes: {
    title: 'Cada clima tiene su vegetación',
    text: 'Del hielo de los polos a la selva del ecuador.',
    legend: 'biome',
  },
  soils: {
    title: 'El suelo decide dónde se puede cultivar',
    text: 'Cuanto más oscuro, más fértil.',
    legend: 'fertility',
  },
  provinces: {
    title: 'La tierra queda dividida en 1.702 provincias',
    text: 'Son los lugares que después van a tener gente, cultivos y dueño.',
    legend: null,
  },
} as const satisfies Record<string, Act>;

/**
 * Qué se ve y desde cuándo (ms). Cada imagen aparece cuando el motor la termina; si llegan dos muy
 * seguidas, la primera se queda 350 ms (la de las placas, 600) y las del medio se saltean. Nunca
 * alarga la generación. `still`: las que se muestran si se pidió menos movimiento.
 */
export const GENESIS: readonly {
  readonly at: number;
  readonly image: string;
  readonly act: keyof typeof ACTS;
  readonly still?: true;
}[] = [
  { at: 0, image: 'ocean', act: 'plates', still: true },
  { at: 1194, image: 'plates', act: 'plates', still: true },
  { at: 1800, image: 'relief2', act: 'mountains' },
  { at: 2150, image: 'relief4', act: 'mountains', still: true },
  { at: 2500, image: 'relief5', act: 'erosion' },
  { at: 2850, image: 'relief7', act: 'erosion' },
  { at: 3200, image: 'relief9', act: 'erosion' },
  { at: 4617, image: 'final', act: 'erosion', still: true },
  { at: 5426, image: 'rain', act: 'climate', still: true },
  { at: 5978, image: 'rivers', act: 'rivers', still: true },
  { at: 6491, image: 'biome', act: 'biomes', still: true },
  { at: 6980, image: 'fertility', act: 'soils', still: true },
  { at: 7677, image: 'provinces', act: 'provinces', still: true },
];

/** Cuándo termina cada etapa del motor (ms): mundo mediano en Node, `ws bench` del 2027-01-01. */
export const STAGES = [
  { name: 'placas', end: 1194 },
  { name: 'relieve', end: 2092 },
  { name: 'erosión', end: 4617 },
  { name: 'clima', end: 5426 },
  { name: 'ríos y lagos', end: 5978 },
  { name: 'biomas', end: 6491 },
  { name: 'suelos', end: 6980 },
  { name: 'provincias', end: 7677 },
  { name: 'tierras que se inundan', end: 7999 },
  { name: 'recursos', end: 8245 },
  { name: 'mares', end: 8783 },
  { name: 'vecinos', end: 8807 },
  { name: 'nombres', end: 8987 },
  { name: 'especies', end: 9420 },
  { name: 'huella', end: 9544 },
] as const;
/** Los mares reciben su nombre cuando termina la etapa de nombres. */
export const NAMED_AT = 8987;
