// Tipografía (P2.4, D68). Dos familias con licencia OFL, auto-hospedadas (D66):
// - Schibsted Grotesk: la UI, los datos y los rótulos políticos;
// - Newsreader: lectura larga y, en cursiva, los rasgos físicos del mapa. Es la convención de los
//   atlas: sans para lo político, serif cursiva para agua y relieve.
//
// Peso medido (woff2, latino, @fontsource-variable 5.3.1): Schibsted 46 kB, la única de la primera
// carga; Newsreader 57 kB, a pedido y sin eje de tamaño óptico (con él son 129 kB).

export const FONT = {
  ui: "'Schibsted Grotesk Variable', 'Helvetica Neue', Arial, sans-serif",
  reading: "'Newsreader Variable', Georgia, serif",
} as const;

export interface TypeStyle {
  readonly family: keyof typeof FONT;
  /** Tamaño y alto de línea (px; el CSS sale en rem de 16 px, para respetar el zoom de texto). */
  readonly size: number;
  readonly line: number;
  readonly weight: number;
  /** Espaciado entre letras (em). */
  readonly tracking: number;
}

/** Escala fija de producto. Nada por debajo de 12 px. */
export const TYPE = {
  caption: { family: 'ui', size: 12, line: 16, weight: 400, tracking: 0 },
  body: { family: 'ui', size: 14, line: 20, weight: 400, tracking: 0 },
  label: { family: 'ui', size: 14, line: 20, weight: 600, tracking: 0 },
  title: { family: 'ui', size: 17, line: 24, weight: 700, tracking: 0 },
  heading: { family: 'ui', size: 24, line: 30, weight: 700, tracking: -0.01 },
  display: { family: 'ui', size: 40, line: 44, weight: 700, tracking: -0.015 },
  /** La fecha de la vista en vivo: el dato más mirado de la app. */
  date: { family: 'ui', size: 24, line: 28, weight: 700, tracking: -0.01 },
  /** Eventos, ficha y crónica: 65–75 caracteres por línea (`measure`). */
  reading: { family: 'reading', size: 17, line: 26, weight: 400, tracking: 0 },
} as const satisfies Record<string, TypeStyle>;

/** Ancho máximo de la lectura larga (ch). */
export const MEASURE_CH = 70;

/**
 * Cifras. `tabular` solo en columnas de números puros: en Schibsted también espacia la puntuación,
 * y "1000 d.C." queda "1000 d . C .". Las fechas van en `text`.
 */
export const NUMERIC = {
  text: 'lining-nums proportional-nums',
  tabular: 'lining-nums tabular-nums',
} as const;

export interface MapLabelStyle {
  readonly family: keyof typeof FONT;
  readonly italic: boolean;
  readonly uppercase: boolean;
  readonly weight: number;
  readonly tracking: number;
  /** Tamaño (px) por zoom; null = no se rotula a ese zoom. */
  readonly size: {
    readonly far: number | null;
    readonly mid: number | null;
    readonly near: number | null;
  };
  /** Orden de colocación: el menor gana el lugar. */
  readonly priority: number;
}

/** Jerarquía de rótulos del mapa (la implementa P3.13). El tamaño de un estado crece con su área. */
export const MAP_LABEL = {
  polity: {
    family: 'ui',
    italic: false,
    uppercase: true,
    weight: 600,
    tracking: 0.2,
    size: { far: 20, mid: 24, near: 22 },
    priority: 1,
  },
  sea: {
    family: 'reading',
    italic: true,
    uppercase: false,
    weight: 400,
    tracking: 0.08,
    size: { far: 19, mid: 18, near: 17 },
    priority: 2,
  },
  capital: {
    family: 'ui',
    italic: false,
    uppercase: false,
    weight: 600,
    tracking: 0,
    size: { far: 12, mid: 13, near: 14 },
    priority: 3,
  },
  range: {
    family: 'reading',
    italic: true,
    uppercase: false,
    weight: 400,
    tracking: 0.12,
    /** De lejos, solo en los modos físicos (D102). */
    size: { far: 13, mid: 14, near: 15 },
    priority: 4,
  },
  river: {
    family: 'reading',
    italic: true,
    uppercase: false,
    weight: 400,
    tracking: 0.04,
    /** De lejos, solo en los modos físicos (D102). */
    size: { far: 12, mid: 13, near: 14 },
    priority: 5,
  },
  city: {
    family: 'ui',
    italic: false,
    uppercase: false,
    weight: 500,
    tracking: 0,
    size: { far: null, mid: 12, near: 13 },
    priority: 6,
  },
  province: {
    family: 'ui',
    italic: false,
    uppercase: false,
    weight: 400,
    tracking: 0.02,
    size: { far: null, mid: null, near: 12 },
    priority: 7,
  },
} as const satisfies Record<string, MapLabelStyle>;
