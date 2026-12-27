// Color de la interfaz (P2.4, dirección C · Atlas suizo, D68). Fuente única: de acá salen
// `tokens.css` (D61) y los números que lee el mapa. Hex sRGB.
//
// Reglas de uso:
// - neutros puros: el color de la pantalla lo ponen el mapa y los datos;
// - UN acento, `accent` (rojo editorial): lo actual y lo seleccionado, nunca decoración;
// - los semánticos no dependen del color: siempre van con ícono y texto (error y acento son de la
//   misma familia).

export const COLOR = {
  /** Fondo de página y paneles. */
  surface: '#ffffff',
  /** Riel, pozos y filas alternas. */
  surfaceSunken: '#f3f3f1',
  /** Superficie bajo el puntero. */
  surfaceHover: '#eaeae7',
  /** Superficie presionada. */
  surfaceActive: '#dededa',
  /** Filete fino que separa (decorativo: no identifica un control). */
  rule: '#d6d6d1',
  /** Borde de un control (campo, casilla): identifica el control, ≥ 3:1. */
  controlBorder: '#81817c',

  /** Texto principal, filete fuerte y fondo del botón primario. */
  ink: '#1f1f1f',
  /** Botón primario bajo el puntero. */
  inkHover: '#3b3b3b',
  /** Texto secundario. */
  inkSecondary: '#4a4a4a',
  /** Rótulos, unidades y notas. */
  inkMuted: '#616161',
  /** Control deshabilitado (WCAG 1.4.3 lo exime; igual se lee). */
  inkDisabled: '#8f8f8a',
  /** Texto sobre `ink`. */
  onInk: '#ffffff',

  /** Lo actual y lo seleccionado. */
  accent: '#c4262e',
  onAccent: '#ffffff',
  /** Fondo de una fila o entidad seleccionada. */
  accentSubtle: '#fbecec',
  /** Anillo de foco (2 px, separado 2 px del control). */
  focus: '#1f1f1f',

  success: '#2a6a45',
  successSubtle: '#e8f3ec',
  warning: '#7d5200',
  warningSubtle: '#fbf1dc',
  error: '#a31d1f',
  errorSubtle: '#fbecec',
  info: '#1d5c8c',
  infoSubtle: '#e8f1f7',
} as const;

export type ColorToken = keyof typeof COLOR;

/** Contraste mínimo WCAG 2.2 AA (ratio): texto, texto grande y no-texto (1.4.3, 1.4.11). */
export const MIN_CONTRAST = { text: 4.5, large: 3, graphic: 3 } as const;

export interface ContrastPair {
  readonly fg: ColorToken;
  readonly bg: ColorToken;
  readonly kind: keyof typeof MIN_CONTRAST;
  readonly use: string;
}

const text = (fg: ColorToken, bgs: readonly ColorToken[], use: string): ContrastPair[] =>
  bgs.map((bg) => ({ fg, bg, kind: 'text', use }));

/**
 * TODOS los pares permitidos. Un componente no usa un par que no esté acá; el test verifica el
 * contraste de cada uno y que ningún token de texto quede sin par.
 */
export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  ...text(
    'ink',
    ['surface', 'surfaceSunken', 'surfaceHover', 'surfaceActive', 'accentSubtle'],
    'texto principal',
  ),
  ...text('inkSecondary', ['surface', 'surfaceSunken', 'surfaceHover'], 'texto secundario'),
  ...text(
    'inkMuted',
    ['surface', 'surfaceSunken', 'surfaceHover', 'accentSubtle'],
    'rótulos y unidades',
  ),
  ...text('onInk', ['ink', 'inkHover'], 'botón primario'),
  ...text('accent', ['surface', 'surfaceSunken', 'accentSubtle'], 'lo actual o seleccionado'),
  ...text('onAccent', ['accent'], 'texto sobre el acento'),
  ...text('success', ['surface', 'successSubtle'], 'mensaje de éxito'),
  ...text('warning', ['surface', 'warningSubtle'], 'mensaje de alerta'),
  ...text('error', ['surface', 'errorSubtle'], 'mensaje de error'),
  ...text('info', ['surface', 'infoSubtle'], 'mensaje informativo'),
  { fg: 'controlBorder', bg: 'surface', kind: 'graphic', use: 'borde de campo' },
  { fg: 'controlBorder', bg: 'surfaceSunken', kind: 'graphic', use: 'borde de campo en el riel' },
  { fg: 'focus', bg: 'surface', kind: 'graphic', use: 'anillo de foco' },
  { fg: 'focus', bg: 'surfaceSunken', kind: 'graphic', use: 'anillo de foco en el riel' },
  { fg: 'accent', bg: 'surfaceHover', kind: 'graphic', use: 'marca de lo actual' },
];
